const key='family-recipes.menu-open';

export function menuExpanded(){
  try {return localStorage.getItem(key)!=='false';}
  catch {return true;}
}

export function rememberMenu(expanded:boolean){
  try {localStorage.setItem(key,String(expanded));}
  catch { /* Keep the choice in memory. */ }
}
