const input=document.getElementById('creator-object-search');
const clear=document.getElementById('creator-object-search-clear');
const list=document.getElementById('creator-object-list');
const status=document.getElementById('creator-object-filter-status');
if(input&&clear&&list&&status){
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru').trim();
 const refresh=()=>{
  const query=normalize(input.value);
  const rows=[...list.children].filter(node=>node.matches('button,[role="button"],.planet-row,.planet-item,.creator-object-item'));
  let shown=0;
  rows.forEach(row=>{const match=!query||normalize(row.textContent).includes(query);row.hidden=!match;if(match)shown++});
  clear.hidden=!input.value;
  status.textContent=query?(shown?'Найдено: '+shown:'Совпадений нет — проверь название.'):'';
 };
 input.addEventListener('input',refresh);
 clear.addEventListener('click',()=>{input.value='';refresh();input.focus()});
 new MutationObserver(refresh).observe(list,{childList:true,subtree:true,characterData:true});
 refresh();
}