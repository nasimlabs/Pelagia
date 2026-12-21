(() => {
  const species = [
    {
      name: 'Crystal Jelly', latin: 'Aequorea victoria', accent: '#89e9f6',
      note: 'A disturbance can set off a blue-green flash around the rim of this nearly transparent jelly. More than a hundred tiny organs produce the light.',
      facts: ['Up to 25 cm', 'Southern California to Vancouver', 'Comb jellies, other small jellies and copepods'],
      source: 'crystal-jelly'
    },
    {
      name: 'Sea Nettle', latin: 'Chrysaora fuscescens', accent: '#ffb478',
      note: 'A sea nettle fishes as it swims. Its tentacles catch drifting prey and pass the meal to four frilly mouth arms, which can trail more than four metres behind the bell.',
      facts: ['Up to 45 cm', 'Coastal North Pacific', 'Young fish, zooplankton and other jellies'],
      source: 'sea-nettle'
    },
    {
      name: 'Lion’s Mane', latin: 'Cyanea capillata', accent: '#ffa9ec',
      note: 'Some of the largest lion’s mane jellies live in Arctic waters. Their tentacles can stretch over 30 metres, yet small fish sometimes shelter among them.',
      facts: ['Typically 50 cm to 1 m', 'Arctic and northern Pacific waters', 'Small crustaceans, fish and moon jellies'],
      source: 'lions-mane-jelly'
    }
  ];
  const $=selector=>document.querySelector(selector);
  const dialog=$('dialog'), canvas=$('#water'), motion=$('#motion'), sound=$('#sound');
  const steps=[...document.querySelectorAll('.steps button')];
  let index=0, gesture, audio, master, enabled=false;
  // A quiet, slowly shifting chord with independent swells on each voice.
  function startAudio(){
    audio=new AudioContext();
    master=audio.createGain();
    master.gain.value=0;
    master.connect(audio.destination);
    [73.42,110,146.8,220.6,277.18,329.63].forEach((hz,i)=>{
      const osc=audio.createOscillator(), gain=audio.createGain();
      const lfo=audio.createOscillator(), depth=audio.createGain();
      osc.frequency.value=hz;
      lfo.frequency.value=.041+i*.014;
      gain.gain.value=.072/(1+i*.5);
      depth.gain.value=gain.gain.value*.77;
      lfo.connect(depth).connect(gain.gain);
      osc.connect(gain).connect(master);
      osc.start(); lfo.start();
    });
  }
  function chime(pitch){
    if(!enabled) return;
    const t=audio.currentTime;
    [1,1.501,2.003].forEach((ratio,i)=>{
      const tone=audio.createOscillator(), gain=audio.createGain();
      tone.frequency.setValueAtTime(pitch*ratio*1.04,t);
      tone.frequency.exponentialRampToValueAtTime(pitch*ratio,t+.29);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.12/(i+1),t+.063);
      gain.gain.exponentialRampToValueAtTime(.0001,t+3.8);
      tone.connect(gain).connect(master);tone.start();tone.stop(t+4);
    });
  }
  function toggleSound(){
    if(!audio) startAudio();
    enabled=!enabled;
    if(enabled) audio.resume();
    master.gain.setTargetAtTime(enabled?.65:0,audio.currentTime,enabled?.42:.05);
    sound.setAttribute('aria-pressed',String(enabled));
    $('#sound-label').textContent=enabled?'Sound on':'Sound off';
    chime(440);
  }
  function pulse(x,y){
    ocean.pulse(x,y);
    chime([220,277.18,329.63,440,493.88][Math.floor((x??innerWidth/2)*5/innerWidth)%5]);
  }
  function select(n,dir){
    const id=(n+species.length)%species.length;
    if(id===index) return;
    ocean.select(id,dir||Math.sign(id-index));
    index=id;
    const item=species[id];
    document.documentElement.style.setProperty('--accent',item.accent);
    $('#number').textContent='0'+(id+1);
    $('h1').textContent=item.name;
    $('.intro i').textContent=item.latin;
    steps.forEach((button,i)=>{
      if(i===id)button.setAttribute('aria-current','true');
      else button.removeAttribute('aria-current');
    });
    if(!ocean.paused&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(const text of [$('.intro .eyebrow'),$('h1'),$('.intro .latin')]){
        text.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:590,easing:'cubic-bezier(.18,.68,.24,1)'});
      }
    }
    chime([329.63,440,277.18][id]);
  }
  function details(){
    const item=species[index];
    $('h2').textContent=item.name;
    $('dialog i').textContent=item.latin;
    $('.note').textContent=item.note;
    document.querySelectorAll('dd').forEach((el,i)=>el.textContent=item.facts[i]);
    $('dialog a').href='https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/'+item.source;
    dialog.showModal();
  }
  function motionLabel(){
    const label=ocean.paused?'Resume motion':'Pause motion';
    motion.setAttribute('aria-label',label);
    motion.title=label+' (P)';
    document.body.classList.toggle('paused',ocean.paused);
  }
  function toggleMotion(){
    ocean.freeze(!ocean.paused);
    motionLabel();
  }
  motionLabel();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{
    ocean.freeze(e.matches);
    motionLabel();
  });
  $('#prev').onclick=()=>select(index-1,-1);
  $('#next').onclick=()=>select(index+1,1);
  steps.forEach((step,i)=>step.onclick=()=>select(i));
  $('#discover').onclick=details;
  $('#close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  motion.onclick=toggleMotion;
  sound.onclick=toggleSound;
  const expand=$('#expand');
  expand.hidden=!document.fullscreenEnabled;
  expand.onclick=async()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { expand.hidden=true; }
  };
  document.addEventListener('fullscreenchange',()=>{
    const label=document.fullscreenElement?'Exit fullscreen':'Enter fullscreen';
    expand.setAttribute('aria-label',label);expand.title=label+' (F)';
  });
  canvas.onpointermove=e=>ocean.steer(e.clientX,e.clientY);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    gesture={x:e.clientX,y:e.clientY};
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  };
  canvas.onpointercancel=()=>{gesture=null;};
  canvas.onpointerup=e=>{
    if(!gesture||!e.isPrimary)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    gesture=null;
    if(e.pointerType==='touch'&&Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
      const dir=dx<0?1:-1;
      select(index+dir,dir);
    }else if(Math.hypot(dx,dy)<12) pulse(e.clientX,e.clientY);
  };
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||dialog.open)return;
    switch(e.key.toLowerCase()){
      case 'arrowright':select(index+1,1);break;
      case 'arrowleft':select(index-1,-1);break;
      case ' ':
        if(e.target.closest('button'))return;
        pulse();break;
      case 'm':toggleSound();break;
      case 'p':toggleMotion();break;
      case 'f':if(!expand.hidden) expand.click();break;
      case 'i':details();break;
      default:return;
    }
    e.preventDefault();
  });
})();
