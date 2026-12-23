const input=document.querySelector('#menu-search');
const clear=document.querySelector('#menu-search-clear');
const sidebar=document.querySelector('.left-panel');
const empty=document.querySelector('#menu-search-empty');
if(input&&clear&&sidebar){
  const entries=()=>[...sidebar.querySelectorAll('.nav-item,.tool-row,.planet-row')];
  const sections=[...sidebar.querySelectorAll('.menu-section')];
  const initialOpen=new Map(sections.map(section=>[section,section.open]));
  function filterMenu(){
    const query=input.value.trim().toLocaleLowerCase('ru');
    let shown=0;
    entries().forEach(entry=>{
      const match=!query||entry.textContent.toLocaleLowerCase('ru').includes(query);
      entry.hidden=!match;
      if(match)shown++;
    });
    sections.forEach(section=>{
      if(query){
        section.open=true;
        const hasMatch=[...section.querySelectorAll('.nav-item,.tool-row,.planet-row')].some(entry=>!entry.hidden);
        section.hidden=!hasMatch;
      }else{
        section.hidden=false;
        section.open=initialOpen.get(section);
      }
    });
    const quick=sidebar.querySelector('.menu-quick-links');
    if(quick)quick.hidden=!!query&&!([...quick.querySelectorAll('.tool-row')].some(entry=>!entry.hidden));
    clear.hidden=!query;
    if(empty)empty.hidden=!query||shown>0;
    input.setAttribute('aria-label',query?'Поиск по меню, найдено: '+shown:'Поиск по меню');
  }
  input.addEventListener('input',filterMenu);
  clear.addEventListener('click',()=>{input.value='';filterMenu();input.focus()});
  input.addEventListener('keydown',event=>{
    if(event.key==='Escape'){input.value='';filterMenu();input.blur()}
  });
  document.addEventListener('keydown',event=>{
    if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
      event.preventDefault();input.focus();input.select();
    }
  });
  filterMenu();
}
