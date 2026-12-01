/* 由 data/game_data.json 生成；保留4.7完整卡池，供5.9规则层读取。 */
window.POEM_CARD_DATA = {
  "version": "5.9",
  "sourceVersion": "4.7",
  "wuxing": [
    "金",
    "木",
    "水",
    "火",
    "土"
  ],
  "colorHex": {
    "金": "#d9a314",
    "木": "#36a565",
    "水": "#2f7fbd",
    "火": "#cf3e32",
    "土": "#8a6135"
  },
  "allTags": [
    "月",
    "酒",
    "剑",
    "山",
    "水",
    "花",
    "雪",
    "风",
    "雁",
    "舟",
    "思",
    "禅",
    "军",
    "情",
    "春",
    "秋"
  ],
  "fxMeta": {
    "attack": {
      "name": "攻击",
      "ico": "⚔",
      "color": "#ffb3a4",
      "desc": "对敌造成N伤害（先破甲）"
    },
    "defense": {
      "name": "护甲",
      "ico": "⛨",
      "color": "#a8cdff",
      "desc": "获得N护甲"
    },
    "draw": {
      "name": "抽",
      "ico": "✎",
      "color": "#ffd873",
      "desc": "抽N张牌"
    },
    "pierce": {
      "name": "破军",
      "ico": "⚡",
      "color": "#ffb066",
      "desc": "无视护甲削对方牌库N张"
    },
    "mend": {
      "name": "归卷",
      "ico": "♻",
      "color": "#8fe3b0",
      "desc": "墓地N张返回牌库底（回血）"
    },
    "seek": {
      "name": "寻句",
      "ico": "☌",
      "color": "#c9a6ff",
      "desc": "从牌库检索本诗N张诗句入手"
    },
    "chainatk": {
      "name": "势",
      "ico": "❋",
      "color": "#ff8fb3",
      "desc": "伤害=本次连携张数×N"
    },
    "shred": {
      "name": "裂甲",
      "ico": "⛏",
      "color": "#9fc8e8",
      "desc": "击碎对方N点护甲（不伤牌库）"
    }
  },
  "poetPassives": {
    "李白": {
      "name": "酒剑豪情",
      "desc": "打出满4张的连携时，追加攻击2。"
    },
    "杜甫": {
      "name": "沉郁顿挫",
      "desc": "你的每次护甲效果额外+1。"
    },
    "王维": {
      "name": "辋川心印",
      "desc": "你的整诗绝技每项效果+1。"
    },
    "白居易": {
      "name": "歌行流转",
      "desc": "打出含≥2首不同诗的连携时，抽1张。"
    },
    "贾岛": {
      "name": "苦吟推敲",
      "desc": "你的每次寻句额外+1张。"
    },
    "高适": {
      "name": "边塞铁马",
      "desc": "打出含攻击或势的连携（≥2张）后，追加破军2。"
    }
  },
  "pools": [
    {
      "poet": "李白",
      "identity": "诗仙·爆发进攻流。高攻击与「势」连携，火金为主色。子流派：①酒(火)爆发——客中行/将进酒/行路难疯狂抽牌转攻击；②剑(金)连携势——侠客行/行路难金色长链滚雪球；③月(水金)共鸣——静夜思/月下独酌/将进酒以「月」互相点亮。",
      "heroes": [
        {
          "id": "青莲剑侠",
          "name": "青莲剑侠",
          "flavor": "十五好剑术，仗剑去国辞亲远游——才思如泉，出手极快。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "翰林谪仙",
          "name": "翰林谪仙",
          "flavor": "仰天大笑出门去，天子呼来不上船——从容持重，攻守自如。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "捉月狂客",
          "name": "捉月狂客",
          "flavor": "古来圣贤皆寂寞，惟有饮者留其名——诗囊厚重，博闻满腹。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "静夜思",
          "tags": [
            "月",
            "思"
          ],
          "cards": [
            {
              "verse": "床前明月光，",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "疑是地上霜。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "举头望明月，",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "低头思故乡。",
              "color": "土",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "金",
                "水"
              ]
            }
          ],
          "full": {
            "name": "望月怀乡",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 5
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "望庐山瀑布",
          "tags": [
            "山",
            "水"
          ],
          "cards": [
            {
              "verse": "日照香炉生紫烟，",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "遥看瀑布挂前川。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "飞流直下三千尺，",
              "color": "水",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "疑是银河落九天。",
              "color": "金",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "银河落天",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "pierce",
                "value": 2
              }
            ],
            "resonanceTag": "山",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "早发白帝城",
          "tags": [
            "舟",
            "山"
          ],
          "cards": [
            {
              "verse": "朝辞白帝彩云间，",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "千里江陵一日还。",
              "color": "水",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "两岸猿声啼不住，",
              "color": "木",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "轻舟已过万重山。",
              "color": "土",
              "type": "defense",
              "value": 4,
              "extraAccept": [
                "水"
              ]
            }
          ],
          "full": {
            "name": "千里一日",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "attack",
                "value": 3
              }
            ],
            "resonanceTag": "舟",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "attack",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "赠汪伦",
          "tags": [
            "舟",
            "情"
          ],
          "cards": [
            {
              "verse": "李白乘舟将欲行，",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "忽闻岸上踏歌声。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "桃花潭水深千尺，",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "不及汪伦送我情。",
              "color": "火",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "踏歌相送",
            "ops": [
              {
                "type": "mend",
                "value": 7
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "黄鹤楼送孟浩然之广陵",
          "tags": [
            "舟",
            "情"
          ],
          "cards": [
            {
              "verse": "故人西辞黄鹤楼，",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "烟花三月下扬州。",
              "color": "木",
              "type": "draw",
              "value": 2
            },
            {
              "verse": "孤帆远影碧空尽，",
              "color": "水",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "唯见长江天际流。",
              "color": "水",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "孤帆远影",
            "ops": [
              {
                "type": "pierce",
                "value": 3
              },
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "望天门山",
          "tags": [
            "山",
            "水"
          ],
          "cards": [
            {
              "verse": "天门中断楚江开，",
              "color": "土",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "碧水东流至此回。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "两岸青山相对出，",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "孤帆一片日边来。",
              "color": "火",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "天门中断",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "defense",
                "value": 6
              }
            ]
          }
        },
        {
          "title": "独坐敬亭山",
          "tags": [
            "山"
          ],
          "cards": [
            {
              "verse": "众鸟高飞尽，",
              "color": "金",
              "type": "pierce",
              "value": 1
            },
            {
              "verse": "孤云独去闲。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "相看两不厌，",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "只有敬亭山。",
              "color": "土",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "相看不厌",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 6
              }
            ]
          }
        },
        {
          "title": "客中行",
          "tags": [
            "酒"
          ],
          "cards": [
            {
              "verse": "兰陵美酒郁金香，",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "玉碗盛来琥珀光。",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "但使主人能醉客，",
              "color": "火",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "不知何处是他乡。",
              "color": "土",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "兰陵醉",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "将进酒·节选",
          "tags": [
            "酒",
            "月"
          ],
          "cards": [
            {
              "verse": "君不见黄河之水天上来，奔流到海不复回。",
              "color": "水",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "人生得意须尽欢，莫使金樽空对月。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "天生我材必有用，千金散尽还复来。",
              "color": "金",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "呼儿将出换美酒，与尔同销万古愁。",
              "color": "火",
              "type": "attack",
              "value": 2,
              "extraAccept": []
            }
          ],
          "full": {
            "name": "万古销愁",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "mend",
                "value": 5
              },
              {
                "type": "draw",
                "value": 1
              }
            ],
            "resonanceTag": "酒",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "侠客行·节选",
          "tags": [
            "剑"
          ],
          "cards": [
            {
              "verse": "赵客缦胡缨，吴钩霜雪明。",
              "color": "金",
              "type": "chainatk",
              "value": 1
            },
            {
              "verse": "银鞍照白马，飒沓如流星。",
              "color": "火",
              "type": "shred",
              "value": 1
            },
            {
              "verse": "十步杀一人，千里不留行。",
              "color": "金",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "事了拂衣去，深藏身与名。",
              "color": "土",
              "type": "pierce",
              "value": 1,
              "extraAccept": []
            }
          ],
          "full": {
            "name": "十步一杀",
            "ops": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "pierce",
                "value": 2
              }
            ],
            "resonanceTag": "剑",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "pierce",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "行路难·节选",
          "tags": [
            "剑",
            "酒"
          ],
          "cards": [
            {
              "verse": "金樽清酒斗十千，玉盘珍羞直万钱。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "停杯投箸不能食，拔剑四顾心茫然。",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "欲渡黄河冰塞川，将登太行雪满山。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "长风破浪会有时，直挂云帆济沧海。",
              "color": "木",
              "type": "chainatk",
              "value": 1,
              "extraAccept": [
                "水"
              ]
            }
          ],
          "full": {
            "name": "长风破浪",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "draw",
                "value": 2
              }
            ],
            "resonanceTag": "剑",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "月下独酌·节选",
          "tags": [
            "月",
            "酒"
          ],
          "cards": [
            {
              "verse": "花间一壶酒，独酌无相亲。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "举杯邀明月，对影成三人。",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "月既不解饮，影徒随我身。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "暂伴月将影，行乐须及春。",
              "color": "火",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "对影三人",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 5
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 1
              }
            ]
          }
        }
      ]
    },
    {
      "poet": "杜甫",
      "identity": "诗圣·沉郁守御流。高护甲与归卷续航，前期以山岳厚防立盘，中期忧思归卷回填牌库，后期整诗爆发打出史诗级反击。子流派：①山岳(土)厚防——望岳/茅屋/春望，叠甲如山；②忧思(水)归卷——月夜忆舍弟/旅夜书怀/江南逢李龟年，墓地回环生生不息；③史诗(火金)反击——蜀相/闻官军收/赠花卿，沉郁蓄力后一击定音。共鸣网络：思(春望·江南逢·蜀相·茅屋)、军(春望·闻官军·蜀相)、月(月夜·旅夜)、舟(绝句·旅夜)、山(望岳→茅屋「安如山」)、酒(登高→闻官军「纵酒还乡」)。",
      "heroes": [
        {
          "id": "裘马少年",
          "name": "裘马少年",
          "flavor": "放荡齐赵间，裘马颇清狂——年少快意，锋芒毕露。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "困守长安",
          "name": "困守长安",
          "flavor": "朝扣富儿门，暮随肥马尘——沉潜蓄力，稳中求变。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "草堂诗圣",
          "name": "草堂诗圣",
          "flavor": "安得广厦千万间——历尽秋风，字字千钧。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "春望",
          "tags": [
            "军",
            "思"
          ],
          "cards": [
            {
              "verse": "国破山河在，城春草木深。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "感时花溅泪，恨别鸟惊心。",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "烽火连三月，家书抵万金。",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "白头搔更短，浑欲不胜簪。",
              "color": "金",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "土"
              ]
            }
          ],
          "full": {
            "name": "山河犹在",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 5
              }
            ],
            "resonanceTag": "思",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "defense",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "登高",
          "tags": [
            "秋",
            "酒"
          ],
          "cards": [
            {
              "verse": "风急天高猿啸哀，渚清沙白鸟飞回。",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "无边落木萧萧下，不尽长江滚滚来。",
              "color": "水",
              "type": "chainatk",
              "value": 1
            },
            {
              "verse": "万里悲秋常作客，百年多病独登台。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "艰难苦恨繁霜鬓，潦倒新停浊酒杯。",
              "color": "火",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "金"
              ]
            }
          ],
          "full": {
            "name": "不尽长江",
            "ops": [
              {
                "type": "chainatk",
                "value": 2
              },
              {
                "type": "mend",
                "value": 5
              }
            ]
          }
        },
        {
          "title": "绝句",
          "tags": [
            "雪",
            "舟"
          ],
          "cards": [
            {
              "verse": "两个黄鹂鸣翠柳，",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "一行白鹭上青天。",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "窗含西岭千秋雪，",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "门泊东吴万里船。",
              "color": "水",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "千秋万里",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "defense",
                "value": 5
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "望岳",
          "tags": [
            "山"
          ],
          "cards": [
            {
              "verse": "岱宗夫如何？齐鲁青未了。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "造化钟神秀，阴阳割昏晓。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "荡胸生曾云，决眦入归鸟。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "会当凌绝顶，一览众山小。",
              "color": "土",
              "type": "defense",
              "value": 4,
              "extraAccept": [
                "金"
              ]
            }
          ],
          "full": {
            "name": "凌绝顶",
            "ops": [
              {
                "type": "defense",
                "value": 8
              },
              {
                "type": "pierce",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "春夜喜雨",
          "tags": [
            "春",
            "水"
          ],
          "cards": [
            {
              "verse": "好雨知时节，当春乃发生。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "随风潜入夜，润物细无声。",
              "color": "水",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "野径云俱黑，江船火独明。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "晓看红湿处，花重锦官城。",
              "color": "木",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "润物无声",
            "ops": [
              {
                "type": "pierce",
                "value": 4
              },
              {
                "type": "mend",
                "value": 5
              }
            ]
          }
        },
        {
          "title": "闻官军收河南河北",
          "tags": [
            "军",
            "酒"
          ],
          "cards": [
            {
              "verse": "剑外忽传收蓟北，初闻涕泪满衣裳。",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "却看妻子愁何在，漫卷诗书喜欲狂。",
              "color": "木",
              "type": "draw",
              "value": 2
            },
            {
              "verse": "白日放歌须纵酒，青春作伴好还乡。",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "即从巴峡穿巫峡，便下襄阳向洛阳。",
              "color": "水",
              "type": "chainatk",
              "value": 1
            }
          ],
          "full": {
            "name": "喜欲狂",
            "ops": [
              {
                "type": "attack",
                "value": 6
              },
              {
                "type": "draw",
                "value": 3
              }
            ],
            "resonanceTag": "酒",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "江南逢李龟年",
          "tags": [
            "花",
            "思"
          ],
          "cards": [
            {
              "verse": "岐王宅里寻常见，",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "崔九堂前几度闻。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "正是江南好风景，",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "落花时节又逢君。",
              "color": "木",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "又逢君",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "赠花卿",
          "tags": [
            "风"
          ],
          "cards": [
            {
              "verse": "锦城丝管日纷纷，",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "半入江风半入云。",
              "color": "水",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "此曲只应天上有，",
              "color": "金",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "人间能得几回闻。",
              "color": "土",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "天上曲",
            "ops": [
              {
                "type": "attack",
                "value": 6
              },
              {
                "type": "pierce",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "蜀相",
          "tags": [
            "军",
            "思"
          ],
          "cards": [
            {
              "verse": "丞相祠堂何处寻？锦官城外柏森森。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "映阶碧草自春色，隔叶黄鹂空好音。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "三顾频烦天下计，两朝开济老臣心。",
              "color": "火",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "出师未捷身先死，长使英雄泪满襟。",
              "color": "金",
              "type": "attack",
              "value": 3
            }
          ],
          "full": {
            "name": "出师未捷",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "mend",
                "value": 6
              }
            ],
            "resonanceTag": "军",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "mend",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "月夜忆舍弟",
          "tags": [
            "月",
            "雁"
          ],
          "cards": [
            {
              "verse": "戍鼓断人行，边秋一雁声。",
              "color": "土",
              "type": "pierce",
              "value": 1
            },
            {
              "verse": "露从今夜白，月是故乡明。",
              "color": "金",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "有弟皆分散，无家问死生。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "寄书长不达，况乃未休兵。",
              "color": "火",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "故乡明",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 5
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 3
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "旅夜书怀",
          "tags": [
            "舟",
            "月"
          ],
          "cards": [
            {
              "verse": "细草微风岸，危樯独夜舟。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "星垂平野阔，月涌大江流。",
              "color": "水",
              "type": "chainatk",
              "value": 1
            },
            {
              "verse": "名岂文章著，官应老病休。",
              "color": "土",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "飘飘何所似，天地一沙鸥。",
              "color": "金",
              "type": "draw",
              "value": 1
            }
          ],
          "full": {
            "name": "天地沙鸥",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "mend",
                "value": 6
              }
            ],
            "resonanceTag": "舟",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "defense",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "茅屋为秋风所破歌·节选",
          "tags": [
            "风",
            "思"
          ],
          "cards": [
            {
              "verse": "布衾多年冷似铁，娇儿恶卧踏里裂。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "床头屋漏无干处，雨脚如麻未断绝。",
              "color": "水",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "自经丧乱少睡眠，长夜沾湿何由彻！",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "安得广厦千万间，大庇天下寒士俱欢颜！风雨不动安如山。",
              "color": "土",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "广厦万间",
            "ops": [
              {
                "type": "defense",
                "value": 7
              },
              {
                "type": "mend",
                "value": 5
              }
            ],
            "resonanceTag": "山",
            "resonanceOps": [
              {
                "type": "defense",
                "value": 6
              }
            ]
          }
        }
      ]
    },
    {
      "poet": "王维",
      "identity": "诗佛·调度控制流——空山不见人，句句自相寻。以寻句检索凑整诗，以禅心百搭接万色：①空山流派（山/禅/月）：鹿柴、鸟鸣涧、山居秋暝层层检索铺库；②相思流派（情/思/春）：红豆、茱萸、春草以归卷回血续航；③塞上奇兵（军/酒）：阳关一杯酒、大漠一道烟，破军直取牌库。行到水穷处，坐看云起时——全色百搭，绝处逢生。",
      "heroes": [
        {
          "id": "少年及第",
          "name": "少年及第",
          "flavor": "新丰美酒斗十千，相逢意气为君饮——灵气逼人。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "亦官亦隐",
          "name": "亦官亦隐",
          "flavor": "中岁颇好道，晚家南山陲——进退有度。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "辋川居士",
          "name": "辋川居士",
          "flavor": "行到水穷处，坐看云起时——静水流深。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "鹿柴",
          "tags": [
            "山",
            "禅"
          ],
          "cards": [
            {
              "verse": "空山不见人，",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "但闻人语响。",
              "color": "金",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "返景入深林，",
              "color": "火",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "复照青苔上。",
              "color": "木",
              "type": "defense",
              "value": 4,
              "extraAccept": [
                "土",
                "金"
              ]
            }
          ],
          "full": {
            "name": "空山返照",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "attack",
                "value": 5
              },
              {
                "type": "defense",
                "value": 5
              }
            ],
            "resonanceTag": "禅",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "竹里馆",
          "tags": [
            "月",
            "禅"
          ],
          "cards": [
            {
              "verse": "独坐幽篁里，",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "弹琴复长啸。",
              "color": "金",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "深林人不知，",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "明月来相照。",
              "color": "金",
              "type": "draw",
              "value": 1,
              "extraAccept": [
                "水"
              ]
            }
          ],
          "full": {
            "name": "明月相照",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "attack",
                "value": 5
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "相思",
          "tags": [
            "情",
            "春"
          ],
          "cards": [
            {
              "verse": "红豆生南国，",
              "color": "火",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "春来发几枝。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "愿君多采撷，",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "此物最相思。",
              "color": "火",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "红豆相思",
            "ops": [
              {
                "type": "mend",
                "value": 7
              },
              {
                "type": "attack",
                "value": 5
              }
            ],
            "resonanceTag": "思",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "九月九日忆山东兄弟",
          "tags": [
            "思",
            "秋"
          ],
          "cards": [
            {
              "verse": "独在异乡为异客，",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "每逢佳节倍思亲。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "遥知兄弟登高处，",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "遍插茱萸少一人。",
              "color": "木",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "遍插茱萸",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 5
              },
              {
                "type": "attack",
                "value": 4
              }
            ],
            "resonanceTag": "情",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "送元二使安西",
          "tags": [
            "酒",
            "情"
          ],
          "cards": [
            {
              "verse": "渭城朝雨浥轻尘，",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "客舍青青柳色新。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "劝君更尽一杯酒，",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "西出阳关无故人。",
              "color": "土",
              "type": "pierce",
              "value": 1
            }
          ],
          "full": {
            "name": "阳关三叠",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "pierce",
                "value": 3
              }
            ],
            "resonanceTag": "军",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "pierce",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "鸟鸣涧",
          "tags": [
            "山",
            "春"
          ],
          "cards": [
            {
              "verse": "人闲桂花落，",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "夜静春山空。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "月出惊山鸟，",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "时鸣春涧中。",
              "color": "水",
              "type": "draw",
              "value": 1,
              "extraAccept": [
                "木",
                "金"
              ]
            }
          ],
          "full": {
            "name": "月惊山鸟",
            "ops": [
              {
                "type": "attack",
                "value": 5
              },
              {
                "type": "draw",
                "value": 2
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "山居秋暝",
          "tags": [
            "山",
            "月"
          ],
          "cards": [
            {
              "verse": "空山新雨后，天气晚来秋。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "明月松间照，清泉石上流。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "竹喧归浣女，莲动下渔舟。",
              "color": "木",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "随意春芳歇，王孙自可留。",
              "color": "土",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "金",
                "木",
                "水",
                "火"
              ]
            }
          ],
          "full": {
            "name": "明月清泉",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 5
              },
              {
                "type": "attack",
                "value": 6
              }
            ],
            "resonanceTag": "山",
            "resonanceOps": [
              {
                "type": "defense",
                "value": 3
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "使至塞上",
          "tags": [
            "军",
            "雁"
          ],
          "cards": [
            {
              "verse": "单车欲问边，属国过居延。",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "征蓬出汉塞，归雁入胡天。",
              "color": "木",
              "type": "pierce",
              "value": 1
            },
            {
              "verse": "大漠孤烟直，长河落日圆。",
              "color": "火",
              "type": "pierce",
              "value": 4
            },
            {
              "verse": "萧关逢候骑，都护在燕然。",
              "color": "金",
              "type": "pierce",
              "value": 2,
              "extraAccept": [
                "火"
              ]
            }
          ],
          "full": {
            "name": "大漠孤烟",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "pierce",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "杂诗·其二",
          "tags": [
            "思",
            "花"
          ],
          "cards": [
            {
              "verse": "君自故乡来，",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "应知故乡事。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "来日绮窗前，",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "寒梅著花未？",
              "color": "木",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "寒梅著花",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "attack",
                "value": 5
              },
              {
                "type": "mend",
                "value": 4
              }
            ]
          }
        },
        {
          "title": "山中送别",
          "tags": [
            "情",
            "春"
          ],
          "cards": [
            {
              "verse": "山中相送罢，",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "日暮掩柴扉。",
              "color": "火",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "春草明年绿，",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "王孙归不归？",
              "color": "土",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "春草再绿",
            "ops": [
              {
                "type": "mend",
                "value": 7
              },
              {
                "type": "defense",
                "value": 5
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "终南别业",
          "tags": [
            "禅",
            "水"
          ],
          "cards": [
            {
              "verse": "中岁颇好道，晚家南山陲。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "兴来每独往，胜事空自知。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "行到水穷处，坐看云起时。",
              "color": "水",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "金",
                "木",
                "火",
                "土"
              ]
            },
            {
              "verse": "偶然值林叟，谈笑无还期。",
              "color": "火",
              "type": "attack",
              "value": 2,
              "extraAccept": [
                "土",
                "水"
              ]
            }
          ],
          "full": {
            "name": "水穷云起",
            "ops": [
              {
                "type": "mend",
                "value": 7
              },
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "attack",
                "value": 4
              }
            ]
          }
        },
        {
          "title": "辛夷坞",
          "tags": [
            "花",
            "禅"
          ],
          "cards": [
            {
              "verse": "木末芙蓉花，",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "山中发红萼。",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "涧户寂无人，",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "纷纷开且落。",
              "color": "土",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "纷纷开落",
            "ops": [
              {
                "type": "attack",
                "value": 6
              },
              {
                "type": "mend",
                "value": 7
              }
            ]
          }
        }
      ]
    },
    {
      "poet": "白居易",
      "identity": "诗魔·长链叙事流。白居易以叙事长诗见长，卡池围绕「势」（chainatk）与抽牌续航构筑：①琵琶·情长链——琵琶行、长恨歌、花非花以「情」共鸣互引，势牌收割长链；②草木·春续航——古原草、大林寺、钱塘湖、忆江南以「春」共鸣铺场归卷，野火烧不尽；③闲适·酒雪小combo——问刘十九与夜雪「酒」「雪」互为共鸣，围炉小循环。木水为主色，末句多留额外可接色，鼓励跨诗接龙、一链到底。",
      "heroes": [
        {
          "id": "长安居易",
          "name": "长安居易",
          "flavor": "野火烧不尽，春风吹又生——初到长安，锐气正盛。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "江州司马",
          "name": "江州司马",
          "flavor": "同是天涯沦落人——阅尽悲欢，叙事绵长。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "醉吟先生",
          "name": "醉吟先生",
          "flavor": "晚号香山居士——诗酒相伴，从容不迫。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "赋得古原草送别",
          "tags": [
            "春",
            "思"
          ],
          "cards": [
            {
              "verse": "离离原上草，一岁一枯荣。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "野火烧不尽，春风吹又生。",
              "color": "火",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "木"
              ]
            },
            {
              "verse": "远芳侵古道，晴翠接荒城。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "又送王孙去，萋萋满别情。",
              "color": "木",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "野火春风",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "defense",
                "value": 7
              }
            ],
            "resonanceTag": "春",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "大林寺桃花",
          "tags": [
            "春",
            "花"
          ],
          "cards": [
            {
              "verse": "人间四月芳菲尽，",
              "color": "木",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "山寺桃花始盛开。",
              "color": "火",
              "type": "draw",
              "value": 2
            },
            {
              "verse": "长恨春归无觅处，",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "不知转入此中来。",
              "color": "土",
              "type": "draw",
              "value": 1
            }
          ],
          "full": {
            "name": "春归此中",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "暮江吟",
          "tags": [
            "月",
            "水"
          ],
          "cards": [
            {
              "verse": "一道残阳铺水中，",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "半江瑟瑟半江红。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "可怜九月初三夜，",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "露似真珠月似弓。",
              "color": "金",
              "type": "pierce",
              "value": 4
            }
          ],
          "full": {
            "name": "月似弓",
            "ops": [
              {
                "type": "pierce",
                "value": 5
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "问刘十九",
          "tags": [
            "酒",
            "雪"
          ],
          "cards": [
            {
              "verse": "绿蚁新醅酒，",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "红泥小火炉。",
              "color": "火",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "晚来天欲雪，",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "能饮一杯无？",
              "color": "火",
              "type": "seek",
              "value": 2
            }
          ],
          "full": {
            "name": "能饮一杯",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "defense",
                "value": 7
              }
            ],
            "resonanceTag": "雪",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "夜雪",
          "tags": [
            "雪"
          ],
          "cards": [
            {
              "verse": "已讶衾枕冷，",
              "color": "金",
              "type": "defense",
              "value": 2
            },
            {
              "verse": "复见窗户明。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "夜深知雪重，",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "时闻折竹声。",
              "color": "木",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "夜深雪重",
            "ops": [
              {
                "type": "attack",
                "value": 6
              },
              {
                "type": "defense",
                "value": 6
              }
            ],
            "resonanceTag": "酒",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "池上",
          "tags": [
            "水",
            "花"
          ],
          "cards": [
            {
              "verse": "小娃撑小艇，",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "偷采白莲回。",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "不解藏踪迹，",
              "color": "土",
              "type": "pierce",
              "value": 3
            },
            {
              "verse": "浮萍一道开。",
              "color": "水",
              "type": "draw",
              "value": 1
            }
          ],
          "full": {
            "name": "浮萍一道",
            "ops": [
              {
                "type": "pierce",
                "value": 4
              },
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 4
              }
            ]
          }
        },
        {
          "title": "钱塘湖春行",
          "tags": [
            "春",
            "水"
          ],
          "cards": [
            {
              "verse": "孤山寺北贾亭西，水面初平云脚低。",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "几处早莺争暖树，谁家新燕啄春泥。",
              "color": "木",
              "type": "draw",
              "value": 2
            },
            {
              "verse": "乱花渐欲迷人眼，浅草才能没马蹄。",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "最爱湖东行不足，绿杨阴里白沙堤。",
              "color": "土",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "最爱湖东",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 5
              }
            ],
            "resonanceTag": "春",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "琵琶行·节选",
          "tags": [
            "情"
          ],
          "cards": [
            {
              "verse": "千呼万唤始出来，犹抱琵琶半遮面。",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "大弦嘈嘈如急雨，小弦切切如私语。",
              "color": "水",
              "type": "chainatk",
              "value": 1
            },
            {
              "verse": "嘈嘈切切错杂弹，大珠小珠落玉盘。",
              "color": "金",
              "type": "chainatk",
              "value": 1
            },
            {
              "verse": "同是天涯沦落人，相逢何必曾相识。",
              "color": "土",
              "type": "draw",
              "value": 1,
              "extraAccept": [
                "木",
                "水"
              ]
            }
          ],
          "full": {
            "name": "珠落玉盘",
            "ops": [
              {
                "type": "chainatk",
                "value": 2
              },
              {
                "type": "draw",
                "value": 2
              }
            ],
            "resonanceTag": "情",
            "resonanceOps": [
              {
                "type": "chainatk",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "长恨歌·节选",
          "tags": [
            "情",
            "思"
          ],
          "cards": [
            {
              "verse": "回眸一笑百媚生，六宫粉黛无颜色。",
              "color": "火",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "七月七日长生殿，夜半无人私语时。",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "在天愿作比翼鸟，在地愿为连理枝。",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "天长地久有时尽，此恨绵绵无绝期。",
              "color": "水",
              "type": "chainatk",
              "value": 1,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "此恨绵绵",
            "ops": [
              {
                "type": "chainatk",
                "value": 2
              },
              {
                "type": "mend",
                "value": 6
              }
            ],
            "resonanceTag": "情",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "忆江南·其一",
          "tags": [
            "春",
            "水"
          ],
          "cards": [
            {
              "verse": "江南好，风景旧曾谙。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "日出江花红胜火，",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "春来江水绿如蓝。",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "能不忆江南？",
              "color": "水",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "火"
              ]
            }
          ],
          "full": {
            "name": "日出江花",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "mend",
                "value": 5
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "卖炭翁·节选",
          "tags": [
            "雪",
            "山"
          ],
          "cards": [
            {
              "verse": "卖炭翁，伐薪烧炭南山中。",
              "color": "火",
              "type": "shred",
              "value": 2
            },
            {
              "verse": "卖炭得钱何所营？身上衣裳口中食。",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "可怜身上衣正单，心忧炭贱愿天寒。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "夜来城外一尺雪，晓驾炭车辗冰辙。",
              "color": "水",
              "type": "pierce",
              "value": 4
            }
          ],
          "full": {
            "name": "炭车辗雪",
            "ops": [
              {
                "type": "pierce",
                "value": 4
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "花非花",
          "tags": [
            "情",
            "思"
          ],
          "cards": [
            {
              "verse": "花非花，雾非雾。",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "夜半来，天明去。",
              "color": "金",
              "type": "pierce",
              "value": 3
            },
            {
              "verse": "来如春梦几多时？",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "去似朝云无觅处。",
              "color": "水",
              "type": "pierce",
              "value": 2
            }
          ],
          "full": {
            "name": "春梦朝云",
            "ops": [
              {
                "type": "pierce",
                "value": 4
              },
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        }
      ]
    },
    {
      "poet": "贾岛",
      "identity": "诗奴·苦吟凑句流：单句清瘦（几乎全是1点小效果），靠寻句/抽牌疯狂挖库凑整诗，整诗爆发冠绝全池。子流派：①推敲检索（禅/月共鸣，护甲抽牌滚雪球）②十年磨剑（秋霜喂剑，「十年一剑」一击斩杀）③羁旅归卷（思/山共鸣，归卷续航磨死对手）。",
      "heroes": [
        {
          "id": "云房无本",
          "name": "云房无本",
          "flavor": "早年为僧号无本——清寂空灵，一击即中。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "推敲行者",
          "name": "推敲行者",
          "flavor": "两句三年得，一吟双泪流——苦吟成癖，字字推敲。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "长江主簿",
          "name": "长江主簿",
          "flavor": "十年磨一剑，霜刃未曾试——厚积薄发。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "寻隐者不遇",
          "tags": [
            "山",
            "禅"
          ],
          "cards": [
            {
              "verse": "松下问童子，",
              "color": "木",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "言师采药去。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "只在此山中，",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "云深不知处。",
              "color": "水",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "木"
              ]
            }
          ],
          "full": {
            "name": "云深不知",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "attack",
                "value": 3
              }
            ],
            "resonanceTag": "禅",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "剑客",
          "tags": [
            "剑",
            "秋"
          ],
          "cards": [
            {
              "verse": "十年磨一剑，",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "霜刃未曾试。",
              "color": "金",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "今日把示君，",
              "color": "火",
              "type": "shred",
              "value": 2
            },
            {
              "verse": "谁有不平事？",
              "color": "金",
              "type": "attack",
              "value": 4,
              "extraAccept": [
                "金"
              ]
            }
          ],
          "full": {
            "name": "十年一剑",
            "ops": [
              {
                "type": "attack",
                "value": 9
              },
              {
                "type": "pierce",
                "value": 3
              }
            ],
            "resonanceTag": "秋",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 4
              }
            ]
          }
        },
        {
          "title": "题诗后",
          "tags": [
            "思",
            "秋"
          ],
          "cards": [
            {
              "verse": "二句三年得，",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "一吟双泪流。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "知音如不赏，",
              "color": "金",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "归卧故山秋。",
              "color": "土",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "一吟双泪",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "题李凝幽居",
          "tags": [
            "月",
            "禅"
          ],
          "cards": [
            {
              "verse": "闲居少邻并，草径入荒园。",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "鸟宿池边树，僧敲月下门。",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "过桥分野色，移石动云根。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "暂去还来此，幽期不负言。",
              "color": "土",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "僧敲月门",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "pierce",
                "value": 3
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "忆江上吴处士",
          "tags": [
            "秋",
            "思"
          ],
          "cards": [
            {
              "verse": "闽国扬帆去，蟾蜍亏复圆。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "秋风生渭水，落叶满长安。",
              "color": "金",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "此地聚会夕，当时雷雨寒。",
              "color": "火",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "兰桡殊未返，消息海云端。",
              "color": "水",
              "type": "seek",
              "value": 2
            }
          ],
          "full": {
            "name": "落叶长安",
            "ops": [
              {
                "type": "attack",
                "value": 5
              },
              {
                "type": "pierce",
                "value": 3
              },
              {
                "type": "draw",
                "value": 1
              }
            ],
            "resonanceTag": "秋",
            "resonanceOps": [
              {
                "type": "pierce",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "暮过山村",
          "tags": [
            "山",
            "月"
          ],
          "cards": [
            {
              "verse": "数里闻寒水，山家少四邻。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "怪禽啼旷野，落日恐行人。",
              "color": "火",
              "type": "attack",
              "value": 3
            },
            {
              "verse": "初月未终夕，边烽不过秦。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "萧条桑柘外，烟火渐相亲。",
              "color": "木",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "烟火相亲",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "attack",
                "value": 4
              }
            ]
          }
        },
        {
          "title": "宿山寺",
          "tags": [
            "月",
            "禅"
          ],
          "cards": [
            {
              "verse": "众岫耸寒色，精庐向此分。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "流星透疏木，走月逆行云。",
              "color": "金",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "绝顶人来少，高松鹤不群。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "一僧年八十，世事未曾闻。",
              "color": "土",
              "type": "seek",
              "value": 2
            }
          ],
          "full": {
            "name": "流星走月",
            "ops": [
              {
                "type": "pierce",
                "value": 3
              },
              {
                "type": "defense",
                "value": 6
              }
            ],
            "resonanceTag": "禅",
            "resonanceOps": [
              {
                "type": "defense",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "送无可上人",
          "tags": [
            "禅",
            "思"
          ],
          "cards": [
            {
              "verse": "圭峰霁色新，送此草堂人。",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "麈尾同离寺，蛩鸣暂别亲。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "独行潭底影，数息树边身。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "终有烟霞约，天台作近邻。",
              "color": "火",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "土"
              ]
            }
          ],
          "full": {
            "name": "烟霞有约",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "defense",
                "value": 5
              },
              {
                "type": "mend",
                "value": 6
              }
            ]
          }
        },
        {
          "title": "病蝉",
          "tags": [
            "思",
            "秋"
          ],
          "cards": [
            {
              "verse": "病蝉飞不得，向我掌中行。",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "折翼犹能薄，酸吟尚极清。",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "露华凝在腹，尘点误侵睛。",
              "color": "水",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "黄雀并鸢鸟，俱怀害尔情。",
              "color": "火",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "酸吟极清",
            "ops": [
              {
                "type": "attack",
                "value": 6
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 5
              }
            ]
          }
        },
        {
          "title": "寄韩潮州愈",
          "tags": [
            "思",
            "秋"
          ],
          "cards": [
            {
              "verse": "此心曾与木兰舟，直到天南潮水头。",
              "color": "水",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "隔岭篇章来华岳，出关书信过泷流。",
              "color": "土",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "峰悬驿路残云断，海浸城根老树秋。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "一夕瘴烟风卷尽，月明初上浪西楼。",
              "color": "金",
              "type": "mend",
              "value": 3,
              "extraAccept": [
                "水"
              ]
            }
          ],
          "full": {
            "name": "月上西楼",
            "ops": [
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "draw",
                "value": 1
              }
            ],
            "resonanceTag": "思",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "三月晦日赠刘评事",
          "tags": [
            "春",
            "思"
          ],
          "cards": [
            {
              "verse": "三月正当三十日，",
              "color": "木",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "风光别我苦吟身。",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "共君今夜不须睡，",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "未到晓钟犹是春。",
              "color": "木",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "晓钟留春",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "雪晴晚望",
          "tags": [
            "雪",
            "山"
          ],
          "cards": [
            {
              "verse": "倚杖望晴雪，溪云几万重。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "樵人归白屋，寒日下危峰。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "野火烧冈草，断烟生石松。",
              "color": "火",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "却回山寺路，闻打暮天钟。",
              "color": "土",
              "type": "draw",
              "value": 1,
              "extraAccept": [
                "金"
              ]
            }
          ],
          "full": {
            "name": "雪霁闻钟",
            "ops": [
              {
                "type": "defense",
                "value": 7
              },
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "draw",
                "value": 1
              }
            ],
            "resonanceTag": "山",
            "resonanceOps": [
              {
                "type": "defense",
                "value": 3
              }
            ]
          }
        }
      ]
    },
    {
      "poet": "高适",
      "identity": "诗侯·边塞直伤流——燕歌破军强攻、别离风雪直伤、咏怀思乡反手（",
      "heroes": [
        {
          "id": "梁宋浪游",
          "name": "梁宋浪游",
          "flavor": "混迹渔樵，落拓不羁——快马轻裘，说走就走。",
          "base": {
            "initHand": 6,
            "drawPerTurn": 3,
            "maxPoems": 3,
            "handCap": 7
          }
        },
        {
          "id": "蓟门从军",
          "name": "蓟门从军",
          "flavor": "万里不惜死，一朝得成功——铁马直击。",
          "base": {
            "initHand": 5,
            "drawPerTurn": 2,
            "maxPoems": 4,
            "handCap": 7
          }
        },
        {
          "id": "渤海县侯",
          "name": "渤海县侯",
          "flavor": "有唐以来，诗人之达者唯适而已——运筹帷幄。",
          "base": {
            "initHand": 4,
            "drawPerTurn": 1,
            "maxPoems": 4,
            "handCap": 9
          }
        }
      ],
      "poems": [
        {
          "title": "别董大·其一",
          "tags": [
            "风",
            "雪"
          ],
          "cards": [
            {
              "verse": "千里黄云白日曛，",
              "color": "土",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "北风吹雁雪纷纷。",
              "color": "水",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "莫愁前路无知己，",
              "color": "土",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "天下谁人不识君。",
              "color": "火",
              "type": "draw",
              "value": 2,
              "extraAccept": [
                "金"
              ]
            }
          ],
          "full": {
            "name": "天下识君",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "defense",
                "value": 5
              }
            ],
            "resonanceTag": "酒",
            "resonanceOps": [
              {
                "type": "draw",
                "value": 1
              },
              {
                "type": "attack",
                "value": 2
              }
            ]
          }
        },
        {
          "title": "塞上听吹笛",
          "tags": [
            "雪",
            "月"
          ],
          "cards": [
            {
              "verse": "雪净胡天牧马还，",
              "color": "水",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "月明羌笛戍楼间。",
              "color": "金",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "借问梅花何处落，",
              "color": "木",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "水"
              ]
            },
            {
              "verse": "风吹一夜满关山。",
              "color": "土",
              "type": "chainatk",
              "value": 1
            }
          ],
          "full": {
            "name": "梅落关山",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "defense",
                "value": 5
              },
              {
                "type": "mend",
                "value": 3
              }
            ],
            "resonanceTag": "月",
            "resonanceOps": [
              {
                "type": "defense",
                "value": 3
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "除夜作",
          "tags": [
            "思",
            "雪"
          ],
          "cards": [
            {
              "verse": "旅馆寒灯独不眠，",
              "color": "火",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "客心何事转凄然。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "故乡今夜思千里，",
              "color": "土",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "霜鬓明朝又一年。",
              "color": "金",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "故园千里",
            "ops": [
              {
                "type": "mend",
                "value": 7
              },
              {
                "type": "defense",
                "value": 6
              }
            ],
            "resonanceTag": "思",
            "resonanceOps": [
              {
                "type": "mend",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "营州歌",
          "tags": [
            "酒",
            "军"
          ],
          "cards": [
            {
              "verse": "营州少年厌原野，",
              "color": "土",
              "type": "shred",
              "value": 1
            },
            {
              "verse": "狐裘蒙茸猎城下。",
              "color": "金",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "虏酒千钟不醉人，",
              "color": "火",
              "type": "draw",
              "value": 2
            },
            {
              "verse": "胡儿十岁能骑马。",
              "color": "木",
              "type": "attack",
              "value": 2
            }
          ],
          "full": {
            "name": "少年骑射",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "pierce",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "燕歌行·节选",
          "tags": [
            "军",
            "剑"
          ],
          "cards": [
            {
              "verse": "汉家烟尘在东北，汉将辞家破残贼。",
              "color": "土",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "战士军前半死生，美人帐下犹歌舞。",
              "color": "火",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "相看白刃血纷纷，死节从来岂顾勋。",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "君不见沙场征战苦，至今犹忆李将军。",
              "color": "土",
              "type": "seek",
              "value": 2,
              "extraAccept": [
                "金",
                "火"
              ]
            }
          ],
          "full": {
            "name": "死节沙场",
            "ops": [
              {
                "type": "pierce",
                "value": 3
              },
              {
                "type": "attack",
                "value": 3
              }
            ],
            "resonanceTag": "军",
            "resonanceOps": [
              {
                "type": "pierce",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "送李少府贬峡中王少府贬长沙",
          "tags": [
            "雁",
            "水"
          ],
          "cards": [
            {
              "verse": "嗟君此别意何如，驻马衔杯问谪居。",
              "color": "火",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "巫峡啼猿数行泪，衡阳归雁几封书。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "青枫江上秋帆远，白帝城边古木疏。",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "圣代即今多雨露，暂时分手莫踌躇。",
              "color": "水",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "归雁传书",
            "ops": [
              {
                "type": "draw",
                "value": 2
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 5
              }
            ]
          }
        },
        {
          "title": "蓟中作·节选",
          "tags": [
            "军",
            "思"
          ],
          "cards": [
            {
              "verse": "策马自沙漠，长驱登塞垣。",
              "color": "土",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "边城何萧条，白日黄云昏。",
              "color": "金",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "一到征战处，每愁胡虏翻。",
              "color": "火",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "惆怅孙吴事，归来独闭门。",
              "color": "土",
              "type": "seek",
              "value": 2
            }
          ],
          "full": {
            "name": "长驱塞垣",
            "ops": [
              {
                "type": "pierce",
                "value": 3
              },
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "塞下曲·节选",
          "tags": [
            "军",
            "月"
          ],
          "cards": [
            {
              "verse": "万鼓雷殷地，千旗火生风。",
              "color": "火",
              "type": "attack",
              "value": 1
            },
            {
              "verse": "日轮驻霜戈，月魄悬雕弓。",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "青海阵云匝，黑山兵气冲。",
              "color": "水",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "万里不惜死，一朝得成功。",
              "color": "土",
              "type": "chainatk",
              "value": 1,
              "extraAccept": [
                "火"
              ]
            }
          ],
          "full": {
            "name": "万鼓雷殷",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "pierce",
                "value": 2
              }
            ],
            "resonanceTag": "军",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 3
              }
            ]
          }
        },
        {
          "title": "金城北楼",
          "tags": [
            "月",
            "水"
          ],
          "cards": [
            {
              "verse": "北楼西望满晴空，积水连山胜画中。",
              "color": "水",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "湍上急流声若箭，城头残月势如弓。",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "垂竿已羡磻溪老，体道犹思塞上翁。",
              "color": "木",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "为问边庭更何事，至今羌笛怨无穷。",
              "color": "土",
              "type": "seek",
              "value": 2
            }
          ],
          "full": {
            "name": "残月如弓",
            "ops": [
              {
                "type": "attack",
                "value": 3
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "defense",
                "value": 5
              }
            ]
          }
        },
        {
          "title": "醉后赠张九旭",
          "tags": [
            "酒"
          ],
          "cards": [
            {
              "verse": "世上谩相识，此翁殊不然。",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "兴来书自圣，醉后语尤颠。",
              "color": "火",
              "type": "seek",
              "value": 2
            },
            {
              "verse": "白发老闲事，青云在目前。",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "床头一壶酒，能更几回眠。",
              "color": "火",
              "type": "mend",
              "value": 3
            }
          ],
          "full": {
            "name": "醉圣颠书",
            "ops": [
              {
                "type": "draw",
                "value": 3
              },
              {
                "type": "mend",
                "value": 6
              }
            ]
          }
        },
        {
          "title": "咏史",
          "tags": [
            "情",
            "思"
          ],
          "cards": [
            {
              "verse": "尚有绨袍赠，",
              "color": "木",
              "type": "defense",
              "value": 4
            },
            {
              "verse": "应怜范叔寒。",
              "color": "水",
              "type": "mend",
              "value": 3
            },
            {
              "verse": "不知天下士，",
              "color": "土",
              "type": "draw",
              "value": 1
            },
            {
              "verse": "犹作布衣看。",
              "color": "木",
              "type": "defense",
              "value": 4
            }
          ],
          "full": {
            "name": "绨袍赠暖",
            "ops": [
              {
                "type": "defense",
                "value": 6
              },
              {
                "type": "mend",
                "value": 6
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        },
        {
          "title": "别董大·其二",
          "tags": [
            "酒",
            "情"
          ],
          "cards": [
            {
              "verse": "六翮飘飖私自怜，",
              "color": "金",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "一离京洛十余年。",
              "color": "土",
              "type": "pierce",
              "value": 2
            },
            {
              "verse": "丈夫贫贱应未足，",
              "color": "木",
              "type": "attack",
              "value": 2
            },
            {
              "verse": "今日相逢无酒钱。",
              "color": "火",
              "type": "draw",
              "value": 1,
              "extraAccept": [
                "火"
              ]
            }
          ],
          "full": {
            "name": "六翮飘飖",
            "ops": [
              {
                "type": "attack",
                "value": 4
              },
              {
                "type": "draw",
                "value": 1
              }
            ],
            "resonanceTag": "雪",
            "resonanceOps": [
              {
                "type": "attack",
                "value": 2
              },
              {
                "type": "draw",
                "value": 1
              }
            ]
          }
        }
      ]
    }
  ]
};
