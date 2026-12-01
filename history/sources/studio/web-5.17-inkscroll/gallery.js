(function renderInkScrollGallery(global){
  'use strict';
  const api=global.POEM517_INKSCROLL;
  const gallery=document.getElementById('gallery');
  const summary=document.getElementById('summary');
  if(!api||!gallery||!summary) return;
  const entries=api.listReady();
  const expected=(global.POEM517_INKSCROLL_MANIFEST&&global.POEM517_INKSCROLL_MANIFEST.expected)||{poems:72,cards:288};
  summary.textContent=`已接入 ${entries.length} / ${expected.poems} 首 · ${entries.length*4} / ${expected.cards} 张 Web 卡`;
  if(!entries.length){
    gallery.append(document.getElementById('emptyTemplate').content.cloneNode(true));
    return;
  }
  for(const entry of entries){
    const section=document.createElement('section'); section.className='poem';
    const head=document.createElement('div'); head.className='poemHead';
    const title=document.createElement('h2'); title.textContent=`${entry.poet}《${entry.title}》`;
    const meta=document.createElement('span'); meta.textContent=`${entry.qualityTier==='production'?'生产稿':'草稿'} · ${entry.moduleId}`;
    head.append(title,meta); section.append(head);
    const mother=document.createElement('img'); mother.className='mother'; mother.loading='lazy'; mother.alt=`${entry.poet}《${entry.title}》连续母卷`; mother.src=api.resolveScroll(entry.poet,entry.title,entry.moduleId); section.append(mother);
    const cards=document.createElement('div'); cards.className='cards';
    ['起','承','转','合'].forEach((role,index)=>{
      const figure=document.createElement('figure'); figure.className='card';
      const image=document.createElement('img'); image.loading='lazy'; image.alt=`《${entry.title}》${role}句卡图`; image.src=api.resolveCardByModule(entry.moduleId,index);
      const caption=document.createElement('figcaption'); caption.textContent=role;
      figure.append(image,caption); cards.append(figure);
    });
    section.append(cards); gallery.append(section);
  }
})(globalThis);
