'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const fmt=n=>new Intl.NumberFormat('id-ID').format(n);
  const distanceText=d=>d>=1000?(d/1000).toLocaleString('id-ID',{maximumFractionDigits:2})+' km':Math.round(d)+' m';
  const present=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
  const clean=v=>present(v)?String(v).trim():'Tidak tersedia';
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const icon=(name)=>el('i','fas fa-'+name);
  const format=new ol.format.GeoJSON();
  const read=(json,kind)=>format.readFeatures(json,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'}).map((f,i)=>{f.setId(kind+'-'+i);f.set('_kind',kind);return f});
  const schoolFeatures=read(json_Sekolah_5,'school'),stationFeatures=read(json_KRL_MRT_LRT_4,'station'),railFeatures=read(json_JalurRel_3,'rail'),lrtFeatures=read(json_JalurLRT_2,'lrt'),boundaryFeatures=read(json_BatasAdministrasi_1,'boundary');
  const allFeatures=[...schoolFeatures,...stationFeatures,...railFeatures,...lrtFeatures,...boundaryFeatures];
  const byId=new Map(allFeatures.map(f=>[f.getId(),f]));
  const type=f=>f.get('_kind');
  const stationType=f=>{let x=clean(f.get('REMARK')).toUpperCase();return x.includes('MRT')?'MRT':x.includes('LRT')?'LRT':'KRL'};
  const schoolLevels=f=>String(f.get('school_typ')||'').toLowerCase().match(/\b(sd|smp|sma|smk)\b/g)||[];
  const levelText=f=>schoolLevels(f).length?[...new Set(schoolLevels(f))].map(x=>x.toUpperCase()).join(' / '):'Jenjang belum diketahui';
  const opText=f=>({government:'Pemerintah / negeri',private:'Swasta',community:'Komunitas','government, private':'Pemerintah & swasta'})[f.get('operator_t')]||'Belum diketahui';
  const name=f=>{
    switch(type(f)){
      case 'school':return [f.get('name'),f.get('nama'),f.get('official_n'),f.get('short_name')].find(present)||'Sekolah tanpa nama';
      case 'station':return clean(f.get('NAMOBJ'));
      case 'rail':return clean(f.get('NAMOBJ'));
      case 'lrt':return present(f.get('NAMOBJ'))?clean(f.get('NAMOBJ')):clean(f.get('REMARK'));
      default:return clean(f.get('NAMOBJ'));
    }
  };
  const subtitle=f=>type(f)==='school'?levelText(f)+' · '+opText(f):type(f)==='station'?'Stasiun '+stationType(f):type(f)==='boundary'?'Batas administrasi':clean(f.get('REMARK'));
  const repCache=new Map();
  function rep(f){
    if(repCache.has(f))return repCache.get(f);
    const g=f.getGeometry(), t=g.getType();
    let p;
    if(t==='Point')p=g.getCoordinates();
    else if(t==='MultiPolygon'){let polygons=g.getPolygons().sort((a,b)=>b.getArea()-a.getArea());p=polygons[0].getInteriorPoint().getCoordinates().slice(0,2)}
    else if(t==='Polygon')p=g.getInteriorPoint().getCoordinates().slice(0,2);
    else p=g.getClosestPoint(ol.extent.getCenter(g.getExtent()));
    repCache.set(f,p);return p;
  }
  const lonlat=p=>ol.proj.toLonLat(p);
  function haversine(a,b){const rad=Math.PI/180,la=a[1]*rad,lb=b[1]*rad,dl=(b[1]-a[1])*rad,dn=(b[0]-a[0])*rad;const h=Math.sin(dl/2)**2+Math.cos(la)*Math.cos(lb)*Math.sin(dn/2)**2;return 6371008.8*2*Math.atan2(Math.sqrt(Math.min(1,h)),Math.sqrt(Math.max(0,1-h)))}
  function distanceToSchool(st,sch){const p=rep(st),g=sch.getGeometry();return g.intersectsCoordinate(p)?0:haversine(lonlat(p),lonlat(g.getClosestPoint(p)))}
  function circle(center,m){const [lon,lat]=lonlat(center).map(x=>x*Math.PI/180),d=m/6371008.8,ring=[];for(let i=0;i<128;i++){const a=2*Math.PI*i/128,la=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(a)),lo=lon+Math.atan2(Math.sin(a)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(la));ring.push(ol.proj.fromLonLat([lo*180/Math.PI,la*180/Math.PI]))}ring.push(ring[0].slice());return new ol.geom.Polygon([ring])}
  const lineStyle=(c,width,dash)=>new ol.style.Style({stroke:new ol.style.Stroke({color:c,width,lineDash:dash,lineCap:'round',lineJoin:'round'})});
  const outlineStyle=(stroke,fill,width=2)=>new ol.style.Style({stroke:new ol.style.Stroke({color:stroke,width}),fill:new ol.style.Fill({color:fill})});
  const baseSources={
    gray:new ol.source.XYZ({url:'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',attributions:'Tiles © Esri',maxZoom:16}),
    osm:new ol.source.OSM({attributions:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',maxZoom:19}),
    sat:new ol.source.XYZ({url:'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',attributions:'Tiles © Esri — Maxar, Earthstar Geographics, dan komunitas GIS',maxZoom:19})
  };
  const base=new ol.layer.Tile({source:baseSources.gray});
  let activeBase='gray',baseLoaded=false,baseErrors=0;
  const boundarySource=new ol.source.Vector({features:boundaryFeatures});
  // Reuse the original QGIS styles verbatim. No geometry override, conversion,
  // point replacement, or simplification is applied to any thematic layer.
  const boundaryLayer=new ol.layer.Vector({source:boundarySource,style:style_BatasAdministrasi_1,declutter:false});
  const railLayer=new ol.layer.Vector({source:new ol.source.Vector({features:railFeatures}),style:style_JalurRel_3,declutter:false});
  const lrtLayer=new ol.layer.Vector({source:new ol.source.Vector({features:lrtFeatures}),style:style_JalurLRT_2,declutter:false});
  const schoolSource=new ol.source.Vector({features:schoolFeatures});
  const schoolLayer=new ol.layer.Vector({source:schoolSource,style:style_Sekolah_5,declutter:false});
  const stationSource=new ol.source.Vector({features:stationFeatures});
  const stationLayer=new ol.layer.Vector({source:stationSource,style:style_KRL_MRT_LRT_4,declutter:false});
  const originalStyles={school:style_Sekolah_5,station:style_KRL_MRT_LRT_4,rail:style_JalurRel_3,lrt:style_JalurLRT_2,boundary:style_BatasAdministrasi_1};
  const bufferSource=new ol.source.Vector(),bufferLayer=new ol.layer.Vector({source:bufferSource,style:outlineStyle('#0d8d78','rgba(22,161,135,.17)',2.5)});
  // Highlights use a stroke on exactly the source geometry. Original symbols
  // are drawn again above the outline, without generated centroid markers.
  const hitHalo=outlineStyle('#087d6e','rgba(0,0,0,0)',4.5);
  const selectHalo=outlineStyle('#075f55','rgba(0,0,0,0)',5.5);
  const selectRing=new ol.style.Style({image:new ol.style.Circle({radius:9,fill:new ol.style.Fill({color:'rgba(0,0,0,0)'}),stroke:new ol.style.Stroke({color:'#075f55',width:2})})});
  function highlightStyle(f,res,selected=false){
    const original=f.get('_original');if(!original)return [];
    const styles=originalStyles[type(original)](original,res)||[];
    const halo=type(original)==='station'?selectRing:selected?selectHalo:hitHalo;
    return [halo,...styles];
  }
  const hitSource=new ol.source.Vector(),hitLayer=new ol.layer.Vector({source:hitSource,style:(f,res)=>highlightStyle(f,res)});
  const selectSource=new ol.source.Vector(),selectLayer=new ol.layer.Vector({source:selectSource,style:(f,res)=>highlightStyle(f,res,true)});
  const measureSource=new ol.source.Vector(),measureLayer=new ol.layer.Vector({source:measureSource,style:lineStyle('#173f43',3,[8,5])});
  const view=new ol.View({center:ol.proj.fromLonLat([106.802,-6.28]),zoom:12,minZoom:9,maxZoom:20,constrainRotation:true});
  const map=new ol.Map({target:'map',layers:[base,bufferLayer,boundaryLayer,lrtLayer,railLayer,stationLayer,schoolLayer,hitLayer,selectLayer,measureLayer],view,controls:[new ol.control.ScaleLine({units:'metric'}),new ol.control.Attribution({collapsible:true,collapsed:false})],interactions:ol.interaction.defaults.defaults({altShiftDragRotate:false,pinchRotate:false})});
  const extent=boundarySource.getExtent();
  const fit=()=>view.fit(extent,{size:map.getSize(),padding:[45,55,55,55],duration:350,maxZoom:14});
  view.fit(extent,{size:map.getSize(),padding:[45,55,55,55],maxZoom:14});
  new ResizeObserver(()=>map.updateSize()).observe($('map'));
  const layers=[
    {id:'school',label:'Sekolah',features:schoolFeatures,layer:schoolLayer,symbol:'school-symbol'},
    {id:'station',label:'Stasiun KRL / MRT / LRT',features:stationFeatures,layer:stationLayer,symbol:'station-symbol mrt'},
    {id:'rail',label:'Jalur rel MRT / KRL',features:railFeatures,layer:railLayer,symbol:'rail-symbol'},
    {id:'lrt',label:'Jalur LRT & rel lainnya',features:lrtFeatures,layer:lrtLayer,symbol:'lrt-line'},
    {id:'boundary',label:'Batas administrasi',features:boundaryFeatures,layer:boundaryLayer,symbol:'boundary-symbol'}
  ];
  for(const l of layers){const row=el('label','layer-row');row.append(el('span','symbol '+l.symbol),el('span','',l.label));const c=el('span','layer-count',fmt(l.features.length));c.id='count-'+l.id;row.append(c);const sw=el('input','switch');sw.type='checkbox';sw.checked=true;sw.id='layer-'+l.id;sw.setAttribute('aria-label','Tampilkan '+l.label);sw.addEventListener('change',()=>{l.layer.setVisible(sw.checked);updateStatus()});row.append(sw);$('layer-list').append(row)}
  function setLayer(kind,on){const l=layers.find(x=>x.id===kind);if(l){l.layer.setVisible(on);$('layer-'+kind).checked=on}}
  let toastTimer;
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3900)}
  function setBase(id,notify=true){activeBase=id;baseLoaded=false;baseErrors=0;base.setVisible(id!=='offline');if(id!=='offline')base.setSource(baseSources[id]);document.querySelectorAll('.base-card').forEach(b=>b.classList.toggle('active',b.dataset.base===id));updateStatus();if(notify&&id==='offline')toast('Peta vektor lokal aktif. Semua data tematik tetap tersedia.')}
  for(const [id,source] of Object.entries(baseSources)){
    source.on('tileloadend',()=>{if(activeBase===id){baseLoaded=true;updateStatus()}});
    source.on('tileloaderror',()=>{if(activeBase===id&&!baseLoaded&&++baseErrors>=4){setBase('offline',false);toast('Peta dasar daring belum tersedia. Beralih ke peta vektor lokal.')}});
  }
  document.querySelectorAll('.base-card').forEach(b=>b.addEventListener('click',()=>setBase(b.dataset.base)));
  $('total-school').textContent=fmt(schoolFeatures.length);
  $('total-station').textContent=fmt(stationFeatures.length);
  $('total-segments').textContent=fmt(railFeatures.length+lrtFeatures.length);
  $('total-area').textContent=Number(boundaryFeatures[0].get('LUASWH')).toLocaleString('id-ID',{maximumFractionDigits:2});
  let filtered=schoolFeatures.slice(),selected=null,bufferHits=[],bufferStation=null,bufferMeters=0,activeTab='explore',drawing=null;
  function updateStatus(){let n=schoolLayer.getVisible()?filtered.length:0;let s=stationLayer.getVisible()?stationFeatures.length:0;$('map-status').textContent=fmt(n)+' sekolah · '+s+' stasiun'+(activeBase==='offline'?' · Vektor':'')}
  function applyFilters(){
    const level=$('level').value,op=$('operator').value;
    filtered=schoolFeatures.filter(f=>{let levels=schoolLevels(f),o=String(f.get('operator_t')||'');return (level==='all'||(level==='unknown'?!levels.length:levels.includes(level)))&&(op==='all'||(op==='other'?(!o.includes('government')&&!o.includes('private')):o.includes(op)))});
    schoolSource.clear();schoolSource.addFeatures(filtered);$('filtered-count').textContent=fmt(filtered.length);$('count-school').textContent=fmt(filtered.length);updateStatus();doSearch();if(!selected)overview();
  }
  $('level').addEventListener('change',applyFilters);$('operator').addEventListener('change',applyFilters);
  $('reset-filters').addEventListener('click',()=>{$('level').value='all';$('operator').value='all';applyFilters()});
  function setTab(tab){activeTab=tab;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$('explore').hidden=tab!=='explore';$('analysis').hidden=tab!=='analysis';if(innerWidth<=680)$('sidebar').classList.add('open')}
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
  function symbolFor(f){return type(f)==='school'?'school-symbol':type(f)==='station'?'station-symbol '+stationType(f).toLowerCase():type(f)==='boundary'?'boundary-symbol':type(f)==='lrt'?'lrt-line':('rail-symbol '+(String(f.get('REMARK')).includes('Lebak Bulus')?'mrt-line':String(f.get('REMARK')).includes('Loopline')?'loop-line':String(f.get('REMARK')).includes('Serpong Line')?'serpong-line':'bogor-line'))}
  function resultButton(f,sub,fn){const b=el('button','result-btn'),txt=el('div','r-text');txt.append(el('strong','',name(f)),el('small','',sub||subtitle(f)));b.append(el('span','symbol '+symbolFor(f)),txt,icon('chevron-right'));b.addEventListener('click',fn||(()=>select(f,true)));return b}
  const qnorm=s=>String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim();
  function doSearch(){const q=qnorm($('search').value),r=$('search-results');r.replaceChildren();$('clear-search').hidden=!q;$('search-hint').hidden=!!q;r.hidden=!q;if(!q)return;
    const pool=[...filtered,...stationFeatures,...railFeatures,...lrtFeatures,...boundaryFeatures];
    const matches=pool.filter(f=>qnorm([name(f),subtitle(f),f.get('addr_full'),f.get('addr_stree'),f.get('name_en')].filter(present).join(' ')).includes(q)).sort((a,b)=>Number(!qnorm(name(a)).startsWith(q))-Number(!qnorm(name(b)).startsWith(q))||name(a).localeCompare(name(b),'id'));
    r.append(el('div','result-count',fmt(matches.length)+' hasil'+(matches.length>100?' · 100 pertama ditampilkan':'')));
    matches.slice(0,100).forEach(f=>r.append(resultButton(f)));
    if(!matches.length)r.append(el('div','empty-state','Tidak ada lokasi yang cocok. Coba kata kunci lain atau reset filter.'));
  }
  $('search').addEventListener('input',doSearch);$('clear-search').addEventListener('click',()=>{$('search').value='';doSearch();$('search').focus()});
  $('search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('search-results').querySelector('.result-btn')?.click()}});
  function bar(label,value,max,c){const row=el('div','bar-row'),top=el('div','bar-label'),track=el('div','bar-track'),fill=el('div','bar-fill');top.append(el('span','',label),el('b','',fmt(value)));fill.style.width=(max?value/max*100:0)+'%';fill.style.background=c;track.append(fill);row.append(top,track);return row}
  function overview(){const d=$('detail-body');d.replaceChildren();$('detail-heading').textContent='Ringkasan wilayah';$('close-detail').title='Tutup panel informasi';$('close-detail').hidden=innerWidth>990;
    const o=el('div','overview-top'),ico=el('span','overview-icon');ico.append(icon('map-marked-alt'));o.append(ico,el('h3','','Jakarta Selatan'),el('p','','Eksplorasi sebaran fasilitas pendidikan dan kedekatannya dengan transportasi publik berbasis rel.'));d.append(o);
    const block=el('div','chart-block');block.append(el('h3','subhead','Jenjang pendidikan · hasil filter'));
    const stat=['sd','smp','sma','smk'].map(l=>[l.toUpperCase(),filtered.filter(f=>schoolLevels(f).includes(l)).length]);
    stat.push(['Belum diketahui',filtered.filter(f=>!schoolLevels(f).length).length]);
    const mx=Math.max(1,...stat.map(x=>x[1]));stat.forEach(([label,val])=>block.append(bar(label,val,mx,'#dba242')));
    block.append(el('p','mini-note','Satu fitur dapat memiliki lebih dari satu jenjang.'));d.append(block);
    const tr=el('div','chart-block');tr.append(el('h3','subhead','Stasiun menurut moda'));
    ['MRT','KRL','LRT'].forEach(k=>{const row=el('div','trans-row');row.append(el('span','symbol station-symbol '+k.toLowerCase()),el('span','','Stasiun '+k),el('b','',fmt(stationFeatures.filter(f=>stationType(f)===k).length)));tr.append(row)});d.append(tr);
    const call=el('div','info-callout');call.append(icon('info-circle'),el('span','','Klik sekolah atau stasiun pada peta untuk melihat atribut, koordinat, dan kedekatan antarobjek.'));d.append(call);
  }
  function addAttr(tbl,key,val){const row=el('div','attr-row'),dt=el('dt','',key),dd=el('dd','',clean(val));row.append(dt,dd);tbl.append(row)}
  function primaryAttrs(f){
    const p=lonlat(rep(f)),rows=[[type(f)==='station'?'Koordinat titik':'Koordinat representatif',p[1].toFixed(6)+', '+p[0].toFixed(6)]];
    if(type(f)==='school'){
      const street=[f.get('addr_stree'),f.get('addr_house')].filter(present).join(' ');
      rows.unshift(['Jenjang',levelText(f)],['Pengelola',opText(f)],['Alamat',present(f.get('addr_full'))?f.get('addr_full'):street],['Kota / wilayah',f.get('addr_city')],['Kapasitas',f.get('capacity')],['Luas geometri',fmt(Math.round(ol.sphere.getArea(f.getGeometry())))+' m²']);
      if(present(f.get('phone')))rows.push(['Telepon',f.get('phone')]);if(present(f.get('email')))rows.push(['Email',f.get('email')]);if(present(f.get('website')))rows.push(['Situs web',f.get('website')]);
    }else if(type(f)==='station')rows.unshift(['Moda',stationType(f)],['Keterangan',f.get('REMARK')],['Metadata',f.get('METADATA')]);
    else if(type(f)==='boundary')rows.unshift(['Provinsi',f.get('WADMPR')],['Luas sumber',fmt(f.get('LUASWH'))+' km²'],['Metadata',f.get('METADATA')]);
    else rows.unshift(['Keterangan',f.get('REMARK')],['Wilayah',f.get('WADMKK')],['Sumber',f.get('SBDATA')||f.get('METADATA')],['Panjang geometri',distanceText(ol.sphere.getLength(f.getGeometry()))]);
    return rows
  }
  function relation(f,desc,click){const b=el('button','relation-card'),div=el('div');div.append(el('strong','',name(f)),el('small','',desc));b.append(icon(type(f)==='station'?'train':'school'),div,icon('chevron-right'));b.addEventListener('click',click||(()=>select(f,true)));return b}
  function renderDetail(f){
    const d=$('detail-body');d.replaceChildren();$('detail-heading').textContent='Detail objek';$('close-detail').hidden=false;$('close-detail').title='Kembali ke ringkasan';
    const card=el('div','detail-card'),tag=el('span','type-tag '+type(f));tag.append(icon(type(f)==='school'?'school':type(f)==='station'?'train':'map'),el('span','',type(f)==='school'?'SEKOLAH':type(f)==='station'?'STASIUN '+stationType(f):type(f)==='boundary'?'ADMINISTRASI':'JALUR REL'));
    card.append(tag,el('h3','',name(f)),el('p','',subtitle(f)));const actions=el('div','detail-actions');let focus=el('button','primary');focus.append(icon('crosshairs'),el('span','','Fokus'));focus.addEventListener('click',()=>focusFeature(f));let copy=el('button','secondary');copy.append(icon('copy'),el('span','','Salin koordinat'));copy.addEventListener('click',async()=>{let p=lonlat(rep(f));const txt=p[1].toFixed(6)+', '+p[0].toFixed(6);try{await navigator.clipboard.writeText(txt);toast('Koordinat disalin.')}catch(e){window.prompt('Salin koordinat ini:',txt)}});actions.append(focus,copy);card.append(actions);d.append(card);
    const heading=el('h3','subhead','Atribut utama'),tbl=el('dl','attribute-table');primaryAttrs(f).forEach(([k,v])=>addAttr(tbl,k,v));d.append(heading,tbl);
    if(type(f)==='school'){const nearest=stationFeatures.map(st=>({st,d:distanceToSchool(st,f)})).sort((a,b)=>a.d-b.d).slice(0,3);d.append(el('h3','subhead','Stasiun terdekat'));nearest.forEach(x=>d.append(relation(x.st,'Stasiun '+stationType(x.st)+' · '+distanceText(x.d))));d.append(el('p','mini-note','Perkiraan jarak lurus ke geometri sekolah, bukan jarak perjalanan.'))}
    if(type(f)==='station'){
      const nearest=schoolFeatures.map(s=>({s,d:distanceToSchool(f,s)})).sort((a,b)=>a.d-b.d).slice(0,3);
      let btn=el('button','primary full');btn.append(icon('bullseye'),el('span','','Analisis jangkauan stasiun'));btn.addEventListener('click',()=>{setTab('analysis');$('station-select').value=f.getId();clearBuffer(false);runBuffer()});d.append(btn);
      const nearbyHeading=el('h3','subhead','Sekolah terdekat');nearbyHeading.style.marginTop='18px';d.append(nearbyHeading);nearest.forEach(x=>d.append(relation(x.s,distanceText(x.d)+' · '+levelText(x.s))));d.append(el('p','mini-note','Jarak lurus ke geometri sekolah.'));
    }
    const detail=el('details'),sum=el('summary','','Seluruh atribut asli'),raw=el('dl','attribute-table');detail.append(sum);const props=f.getProperties();Object.keys(props).filter(k=>k!=='geometry'&&!k.startsWith('_')).forEach(k=>addAttr(raw,k,props[k]));detail.append(raw);d.append(detail);
    d.scrollTop=0;
  }
  function showInspector(){if(innerWidth<=990){$('inspector').classList.add('open');if(innerWidth<=680)$('sidebar').classList.remove('open')}}
  function select(f,focus=false){selected=f;selectSource.clear();const overlay=new ol.Feature({geometry:f.getGeometry().clone(),_original:f});selectSource.addFeature(overlay);if(type(f)==='school'&&!filtered.includes(f))toast('Sekolah ini berada di luar filter aktif, tetapi pilihan tetap ditampilkan.');else setLayer(type(f),true);
    if(activeTab==='analysis'&&type(f)==='station'&&$('station-select').value!==f.getId()){$('station-select').value=f.getId();clearBuffer(false)}
    renderDetail(f);if(!(activeTab==='analysis'&&type(f)==='station'&&innerWidth<=680))showInspector();else $('sidebar').classList.add('open');if(focus)focusFeature(f);updateStatus();
  }
  function focusFeature(f){let g=f.getGeometry();if(type(f)==='station'){view.animate({center:rep(f),zoom:Math.max(view.getZoom(),16),duration:450})}else view.fit(g.getExtent(),{size:map.getSize(),padding:[80,65,80,65],maxZoom:type(f)==='school'?17:15,duration:450});if(innerWidth<=680)$('sidebar').classList.remove('open')}
  function clearSelected(){selected=null;selectSource.clear();overview()}
  $('close-detail').addEventListener('click',()=>{if(selected)clearSelected();else $('inspector').classList.remove('open')});
  const stationList=stationFeatures.slice().sort((a,b)=>name(a).localeCompare(name(b),'id'));
  $('station-select').append(new Option('Pilih stasiun…',''));stationList.forEach(f=>$('station-select').append(new Option(name(f)+' — '+stationType(f),f.getId())));
  function updateRadius(){const m=Number($('radius').value);$('radius-value').textContent=distanceText(m);document.querySelectorAll('[data-radius]').forEach(b=>b.classList.toggle('active',Number(b.dataset.radius)===m))}
  $('radius').addEventListener('input',()=>{updateRadius();clearBuffer(false)});document.querySelectorAll('[data-radius]').forEach(b=>b.addEventListener('click',()=>{$('radius').value=b.dataset.radius;updateRadius();clearBuffer(false)}));$('station-select').addEventListener('change',()=>clearBuffer(false));
  function clearBuffer(show=true){bufferHits=[];bufferStation=null;bufferMeters=0;bufferSource.clear();hitSource.clear();$('buffer-legend').hidden=true;$('export-buffer').disabled=true;$('buffer-results').replaceChildren();$('buffer-results').className='empty-state';$('buffer-results').append(icon('chart-bar'),el('p','','Belum ada hasil. Pilih stasiun dan radius untuk memulai.'));if(show)toast('Hasil analisis dihapus.')}
  function runBuffer(){const st=byId.get($('station-select').value);if(!st){toast('Pilih stasiun terlebih dahulu.');$('station-select').focus();return}clearBuffer(false);const meters=Number($('radius').value),polygon=circle(rep(st),meters);bufferStation=st;bufferMeters=meters;bufferHits=schoolFeatures.map(f=>({f,d:distanceToSchool(st,f)})).filter(x=>x.d<=meters).sort((a,b)=>a.d-b.d);bufferSource.addFeature(new ol.Feature({geometry:polygon}));hitSource.addFeatures(bufferHits.map(x=>new ol.Feature({geometry:x.f.getGeometry().clone(),_original:x.f})));setLayer('station',true);$('buffer-legend').hidden=false;$('export-buffer').disabled=false;
    const r=$('buffer-results');r.className='';const stat=el('div','buffer-stat');stat.append(el('strong','',fmt(bufferHits.length)),el('p','','fitur sekolah dalam radius '+distanceText(meters)+' dari '+name(st)),el('p','',((bufferHits.length/schoolFeatures.length)*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'% dari '+fmt(schoolFeatures.length)+' fitur sekolah'));r.append(stat);
    if(!bufferHits.length)r.append(el('p','hint','Tidak ada fitur sekolah dalam radius ini. Coba perbesar radius.'));
    else{const list=el('div','result-list');bufferHits.forEach(x=>list.append(resultButton(x.f,distanceText(x.d)+' · '+levelText(x.f))));r.append(list)}
    r.append(el('p','hint','Jarak merupakan perkiraan garis lurus terdekat ke geometri sekolah. Seluruh fitur sekolah dianalisis.'));view.fit(polygon.getExtent(),{size:map.getSize(),padding:[75,70,90,70],maxZoom:17,duration:500});if(innerWidth<=680){$('sidebar').classList.remove('open');$('inspector').classList.remove('open')}updateStatus();toast(fmt(bufferHits.length)+' fitur sekolah ditemukan di sekitar '+name(st)+'.');
  }
  $('run-buffer').addEventListener('click',runBuffer);$('clear-buffer').addEventListener('click',()=>clearBuffer(true));
  function exportCsv(filename,rows){const quote=v=>{let s=String(v??'');if(/^[=+@-][^0-9]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const blob=new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('CSV siap diunduh.')}
  const schoolRow=f=>{const p=lonlat(rep(f));return [f.getId(),f.get('osm_id'),name(f),levelText(f),opText(f),f.get('addr_full')||f.get('addr_stree')||'',p[1].toFixed(7),p[0].toFixed(7)]};
  const cols=['id_fitur','osm_id','nama','jenjang','pengelola','alamat','latitude','longitude'];
  $('export-filter').addEventListener('click',()=>exportCsv('Sekolah_Jakarta_Selatan_Filter.csv',[cols,...filtered.map(schoolRow)]));
  $('export-buffer').addEventListener('click',()=>{if(bufferStation)exportCsv('Analisis_Jangkauan_Stasiun.csv',[[...cols,'stasiun','moda','radius_m','jarak_lurus_m'],...bufferHits.map(x=>[...schoolRow(x.f),name(bufferStation),stationType(bufferStation),bufferMeters,Math.round(x.d)])])});
  const hover=el('div','map-chip');hover.style.pointerEvents='none';hover.hidden=true;const hoverOverlay=new ol.Overlay({element:hover,offset:[12,12],positioning:'top-left',stopEvent:false});map.addOverlay(hoverOverlay);
  function featureAt(pixel){const hit=[];map.forEachFeatureAtPixel(pixel,(f,l)=>{if((l===hitLayer||l===selectLayer)&&f.get('_original'))hit.push(f.get('_original'));else if(l===schoolLayer||l===stationLayer||l===railLayer||l===lrtLayer||l===boundaryLayer){if(l!==boundaryLayer)hit.push(f);else{const coord=map.getCoordinateFromPixel(pixel),p=f.getGeometry().getClosestPoint(coord);if(Math.hypot(coord[0]-p[0],coord[1]-p[1])<view.getResolution()*7)hit.push(f)}}},{hitTolerance:5});return hit.sort((a,b)=>({station:0,school:1,rail:2,lrt:3,boundary:4}[type(a)]-({station:0,school:1,rail:2,lrt:3,boundary:4}[type(b)])))[0]}
  map.on('pointermove',e=>{const p=lonlat(e.coordinate);$('coords').textContent=Math.abs(p[0]).toFixed(5)+'° '+(p[0]>=0?'BT':'BB')+' · '+Math.abs(p[1]).toFixed(5)+'° '+(p[1]>=0?'LU':'LS');if(e.dragging||drawing){hover.hidden=true;return}const f=featureAt(e.pixel);map.getTargetElement().style.cursor=f?'pointer':'';if(f){hover.textContent=name(f)+' · '+(type(f)==='station'?'Stasiun '+stationType(f):type(f)==='school'?'Sekolah':'Jalur / batas');hover.hidden=false;hoverOverlay.setPosition(e.coordinate)}else hover.hidden=true});
  map.on('singleclick',e=>{if(drawing)return;const f=featureAt(e.pixel);if(f)select(f,false);else if(selected)clearSelected()});
  map.getTargetElement().addEventListener('pointerleave',()=>{hover.hidden=true});
  function zoomLabel(){$('zoom-label').textContent='Zoom '+view.getZoom().toFixed(1)}view.on('change:resolution',zoomLabel);zoomLabel();
  $('zoom-in').addEventListener('click',()=>view.animate({zoom:Math.min(20,view.getZoom()+1),duration:250}));$('zoom-out').addEventListener('click',()=>view.animate({zoom:Math.max(9,view.getZoom()-1),duration:250}));$('fit').addEventListener('click',fit);
  function stopMeasure(){if(drawing){map.removeInteraction(drawing);drawing=null}$('measure').classList.remove('active')}
  $('measure').addEventListener('click',()=>{if(drawing){stopMeasure();toast('Pengukuran selesai.');return}measureSource.clear();map.getOverlays().getArray().filter(x=>x.get('measurement')).forEach(x=>map.removeOverlay(x));drawing=new ol.interaction.Draw({source:measureSource,type:'LineString'});map.addInteraction(drawing);$('measure').classList.add('active');toast('Klik titik awal dan titik berikutnya. Klik dua kali untuk menyelesaikan.');drawing.on('drawend',e=>{const len=ol.sphere.getLength(e.feature.getGeometry());stopMeasure();toast('Panjang terukur: '+distanceText(len));const last=e.feature.getGeometry().getLastCoordinate();const marker=el('div','map-chip',distanceText(len));marker.id='measure-label';const ov=new ol.Overlay({element:marker,offset:[0,-12],positioning:'bottom-center',stopEvent:false});map.getOverlays().getArray().filter(x=>x.get('measurement')).forEach(x=>map.removeOverlay(x));ov.set('measurement',true);map.addOverlay(ov);ov.setPosition(last)})});
  $('clear-selection').addEventListener('click',()=>{clearSelected();stopMeasure();measureSource.clear();map.getOverlays().getArray().filter(x=>x.get('measurement')).forEach(x=>map.removeOverlay(x));toast('Pilihan objek dan pengukuran dihapus.')});
  $('brand-home').addEventListener('click',e=>{e.preventDefault();fit();clearSelected()});
  $('legend-toggle').addEventListener('click',()=>{const b=$('legend-body');b.hidden=!b.hidden;$('legend-toggle').replaceChildren(icon(b.hidden?'chevron-up':'chevron-down'))});
  $('about-open').addEventListener('click',()=>$('about').showModal());$('about-close').addEventListener('click',()=>$('about').close());$('about').addEventListener('click',e=>{if(e.target===$('about'))$('about').close()});
  $('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){toast('Mode layar penuh tidak tersedia pada browser ini.')}});
  $('close-sidebar').addEventListener('click',()=>$('sidebar').classList.remove('open'));$('toggle-sidebar').addEventListener('click',()=>{$('sidebar').classList.toggle('open');$('inspector').classList.remove('open')});$('toggle-detail').addEventListener('click',()=>{$('inspector').classList.toggle('open');$('sidebar').classList.remove('open')});
  // The map remains available with the local vector data even if online imagery fails.
  overview();updateRadius();updateStatus();setTimeout(()=>{if(activeBase!=='offline'&&!baseLoaded&&baseErrors>0)setBase('offline',false)},6500);
  window.webgis={map,schoolFeatures,stationFeatures,select,runBuffer,fit,get state(){return {filtered:filtered.length,selected:selected?.getId(),buffer:bufferHits.length,base:activeBase}}};
})();
