export const ELEMENT_COLORS={金:'#dfbb64',木:'#62b990',水:'#69b8e4',火:'#de8268',土:'#bcab7e'};
export function chainHint(card,chain,selected=false,canAct=true,canReorder=false){
 if(selected)return {kind:'selected',text:'已选'};
 if(!canAct)return {kind:'idle',text:''};
 if(!chain.length)return {kind:'start',text:'可作起句'};
 if(chain.length>=4)return {kind:'blocked',text:'连携已满'};
 const front=!!card.accept?.includes(chain[0].color),back=!!chain.at(-1).accept?.includes(card.color);
 if(front&&back)return {kind:'both',text:'◀ 两端可接 ▶'};
 if(front)return {kind:'front',text:'◀ 接到前端'};
 if(back)return {kind:'back',text:'接到后端 ▶'};
 return canReorder?{kind:'reorder',text:'自动重排可接'}:{kind:'blocked',text:'不可连接'};
}
