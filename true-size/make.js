// node true-size/make.js -> true-size/index.html: takes the finished game (../index.html) and gives everything on the boards its real size.
// Run it after "node build.js". The brain data and photos are shared with the main game.
const fs=require('fs'),path=require('path');
let s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const r=(a,b,n=1)=>{const c=s.split(a).length-1;if(c!==n)throw Error(`${c} matches, expected ${n}: ${a.slice(0,80)}`);s=s.split(a).join(b)};
// body lengths in mm
[['melanogaster',2.5],['suzukii',2.75],['virilis',2.9],['indianus',3],['hydei',2.8]].forEach(([k,mm])=>{const re=new RegExp(`(\\{n:'[DZ]\\. ${k}',)`);if(!re.test(s))throw Error(k);s=s.replace(re,`$1mm:${mm},`)});
r("const at=c=>new V(","// real size: millimetres in one unit of the 3D scene. The boards are 8.38 (fruit) and 8.24 (dish) units wide\n// and the camera stands further from the smaller ones, so every board, fly and larva is seen at one common scale\nconst MM=()=>({banana:35/8.38,kiwi:46/8.38,petri:60/8.24})[cfg.board],LARVA=1.5,SEED=[2.3,.9,1.3],BODY=1.82;\nconst at=c=>new V(");
r("new V(.13,.055,.08)","new V(...SEED.map(v=>v/2/MM()))");
r("const per=R>.42?16:9;","const per=c10(R)?8:3;");r("function pile(","const c10=R=>R>.455;\nfunction pile(");r("y+.055+l*.085+bed(d,R)","y+.09+l*.15+bed(d,R)");
r("k=Math.max(.25,Math.min(.46,R*.86))","k=LARVA/MM()");
r("(o.a.y-.5)*U,o.t,.3,o.t)","(o.a.y-.5)*U,o.t,LARVA/MM(),o.t)");r("o.t+k*5,.3,o.t","o.t+k*5,LARVA/MM(),o.t");r("a,.3,900+i","a,LARVA/MM(),900+i");
r("o.scale.setScalar((E.N>4?.62:.72)*F.size)","o.scale.setScalar(F.mm/BODY/MM())");
r("new THREE.RingGeometry(.78,.86,56)","new THREE.RingGeometry(.52,.58,56)");
r("orb.minDistance=5","orb.minDistance=1.8");r("cam.position.set(0,13.1,11.3)","cam.position.set(0,13.1,11.3)");r("orb.target.set(0,0,.2)","orb.target.set(0,0,.3)");
// printed seeds of the kiwi: 2.3 x 1.3 mm on a 46 mm slice
r("i<64;i++){const a=i/64*TAU","i<34;i++){const a=i/34*TAU");r("q.ellipse(0,0,.0125,.0065,0,0,TAU)","q.ellipse(0,0,.032,.019,0,0,TAU)");r("q.ellipse(0,0,.0085,.0042,0,0,TAU)","q.ellipse(0,0,.0262,.0148,0,0,TAU)");
// one common scale for all boards
r("grid.repeat.set(22,22);","grid.repeat.set(44,44);floorGrid=grid;");r("new THREE.PlaneGeometry(90,90)","new THREE.PlaneGeometry(180,180)");
r("const tables={banana","let floorGrid,far=1;\nconst tables={banana");
r("function backdrop(){","function common(){const z=60/8.24/MM();cam.position.sub(orb.target).multiplyScalar(z/far);orb.target.multiplyScalar(z/far);cam.position.add(orb.target);far=z;orb.maxDistance=26*z;sc.fog.near=17*z;sc.fog.far=42*z;floorGrid.repeat.set(44/z,44/z);halo.scale.setScalar(35/8.38/MM())}\nfunction backdrop(){common();");
r("k=st?1.1:.95;s.scale.set(k,k,1)","k=(st?1.1:.95)*far;s.scale.set(k,k,1)");
// holes: as wide as the row allows (at most 3 mm in radius), closer to the edge where there is more room
r("slot=TAU/(E.N*(E.K+.9)),st=l===E.K;","slot=TAU/(E.N*(E.K+.6)),st=l===E.K,q=slot*.465,hole=Math.min(.3/MM(),.372*q/(1+q));");
r("r=st?.497:.335;","r=st?.497:.372-hole;");r("r:st?.046:Math.min(.05,.335*slot*.46)","r:st?.046:hole");
// nothing sticks through the wall of its hole
r("d=R*.66*Math.sqrt((j+.35)/per)*(1-l*.12)","d=Math.max(.02,R*.86-SEED[0]/2/MM())*Math.sqrt((j+.35)/per)*(1-l*.12)");
r("d=R*(m<4?.38:.54+l*.05)*Math.sqrt((j+.55)/m)","d=Math.min(R*(m<4?.38:.54+l*.05),Math.sqrt(Math.max(.001,R*R*.64-k*k*.3)))*Math.sqrt((j+.55)/m)");
// fly cards: one frame, our 3D model first, then the real photos
r("const k=f.dataset.k,more=MORE[k];if(!more)continue;","const k=f.dataset.k,more=MORE[k]||[],old=f.previousElementSibling,model3=old.querySelector('canvas'),c3=old.textContent;f.prepend(model3);old.remove();");
r("n=more.length+1,","n=more.length+2,");
r("i=(i+d+n)%n;const m=more[i-1],","i=(i+d+n)%n;const m=more[i-2],p=Math.max(1,i);model3.hidden=i>0;img.hidden=!i;cr.style.visibility=i?'':'hidden';");
r("real=tr?'Gerçeği':'The real one',ex=","const real=tr?'Gerçeği':'The real one',ex=");
r("img.src=`photos/${k}${i?'-'+(i+1):''}.jpg`;cap.textContent=`${m?real+ex:c0} ${i+1}/${n}`","img.src=`photos/${k}${p>1?'-'+p:''}.jpg`;cap.textContent=`${i?m?real+ex:c0:c3} ${i+1}/${n}`");
r("<title>Drosophila mancalae</title>","<title>Drosophila mancalae, true size</title>");r("<h1>Drosophila mancalae</h1>","<h1>Drosophila mancalae, true size</h1>");
r("$('sub').textContent=L(","$('sub').textContent=L('Flies, larvae, seeds and boards are all to scale. ','Sinekler, larvalar, tohumlar ve tahtalar gerçek oranlarında. ')+L(");
// shared files are one folder up
for(const f of['wiring.js','brain-data.js']){if(!s.includes(`"${f}"`)&&!s.includes(`'${f}'`))throw Error(f);s=s.replace(new RegExp(`(["'])${f.replace('.','\\.')}\\1`,'g'),`$1../${f}$1`)}
s=s.replace(/(["'`])photos\//g,'$1../photos/');
fs.writeFileSync(path.join(__dirname,'index.html'),s);
