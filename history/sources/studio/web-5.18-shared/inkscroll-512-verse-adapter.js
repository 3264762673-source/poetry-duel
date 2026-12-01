/*
 * 诗战 5.18 Original：5.12 verseArt → 5.17 四切片的只读适配器。
 *
 * 此文件唯一职责是为已有的 5.12 卡牌渲染函数提供图片 URL：
 * - 输入仍是 verseArt(poet, verse, color)；
 * - 命中时返回 art_v4 的单张 web 卡切片；
 * - 未命中、清单不可用或运行层不可用时，逐字回退原 5.12 SVG 函数。
 *
 * 不读取或写入对局 state、config、NET、localStorage / IndexedDB，亦不改卡牌数据。
 */
(function installPoem518VerseArtAdapter(global){
  'use strict';

  const originalVerseArt=typeof global.verseArt==='function'
    ? global.verseArt.bind(global)
    : ()=>'';

  function findPoemLine(poet, verse, color){
    const data=global.POEM47_DATA;
    const pools=data&&Array.isArray(data.pools)?data.pools:[];
    const poetPool=pools.find(pool=>pool&&pool.poet===poet);
    if(!poetPool||!Array.isArray(poetPool.poems)) return null;
    for(const poem of poetPool.poems){
      const cards=poem&&Array.isArray(poem.cards)?poem.cards:[];
      const index=cards.findIndex(card=>card&&card.verse===verse&&(color==null||card.color===color));
      if(index>=0) return Object.freeze({title:poem.title,index});
    }
    return null;
  }

  function resolve(poet, verse, color){
    try{
      const runtime=global.POEM517_INKSCROLL;
      const match=findPoemLine(poet,verse,color);
      const art=runtime&&match&&typeof runtime.resolveCard==='function'
        ? runtime.resolveCard(poet,match.title,match.index)
        : '';
      if(art) return art;
    }catch(error){}
    return originalVerseArt(poet,verse,color);
  }

  global.verseArt=resolve;
  global.POEM518_VERSE_ART=Object.freeze({
    edition:'original',
    source:'5.12 verseArt',
    target:'5.17 art_v4 web cards',
    resolve,
    findPoemLine
  });
})(globalThis);
