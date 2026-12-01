window.POEM64_CAPS={"李白": [4, 5, 4], "杜甫": [5, 4, 5], "王维": [5, 5, 4], "白居易": [5, 5, 4], "贾岛": [6, 5, 4], "高适": [6, 5, 5]};
window.applyPoem64Forms=function(pools){for(const pool of pools)pool.heroes.forEach((h,i)=>h.base.maxPoems=window.POEM64_CAPS[pool.poet][i]);};
window.poem64Cap=function(poet,heroId){const pool=POOLS.find(p=>p.poet===poet);const i=pool?.heroes.findIndex(h=>h.id===heroId);return i>=0?window.POEM64_CAPS[poet][i]:4;};
