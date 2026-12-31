const input=document.getElementById('creator-object-search');
const clear=document.getElementById('creator-object-search-clear');
const list=document.getElementById('creator-object-list');
const status=document.getElementById('creator-object-filter-status');
if(input&&clear&&list&&status){
 const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru').trim();
 input.setAttribute('aria-controls','creator-object-list');
 const refresh=()=>{
  const query=normalize(input.value);
  const rows=[...list.children].filter(node=>node.matches('button,[role="button"],.planet-row,.planet-item,.creator-object-item'));
  let shown=0;
  rows.forEach(row=>{
   const match=!query||normalize(row.textContent).includes(query);
   row.hidden=!match;
   if(match)shown++;
  });
  const empty=list.querySelector('.creator-object-empty');
  if(empty)empty.hidden=Boolean(query)||rows.length>0;
  clear.hidden=!input.value;
  status.textContent=query?(shown?'Найдено: '+shown:'Совпадений нет — проверь название.'):(rows.length?'Объектов: '+rows.length:'');
 };
 input.addEventListener('input',refresh);
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&input.value){
   event.preventDefault();
   input.value='';
   refresh();
  }
 });
 clear.addEventListener('click',()=>{
  input.value='';
  refresh();
  input.focus();
 });
 new MutationObserver(refresh).observe(list,{childList:true,subtree:true,characterData:true});
 refresh();
}