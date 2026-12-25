import {signal} from '@angular/core';
import {localDraftSchema} from '../../domain/recipes/local-draft';

export class EditorDraftStore {
  readonly warning = signal('');
  private readonly key:string;
  private blocked=false;

  constructor(private readonly uid:string|undefined,private readonly recipeId:string|null,private readonly importing:boolean){
    this.key = importing ? 'family-recipes.recipe-draft.import.' + uid
      : 'family-recipes.recipe-draft.v2.' + JSON.stringify([uid,recipeId]);
  }

  read(){
    if(!this.uid)return;
    try {
      const raw=localStorage.getItem(this.key);
      if(raw===null)return;
      const data=JSON.parse(raw);
      const draft=localDraftSchema.parse(data);
      const ownerMatches=this.importing ? draft.importedBy===this.uid :
        data.ownerUid===this.uid && data.recipeId===this.recipeId && !draft.importedBy;
      if (!ownerMatches) throw new Error('Draft mismatch');
      return draft;
    } catch {
      this.blocked=true;
      this.warning.set('Черновата не може да бъде прочетена. Автоматичното запазване е спряно, за да запазим оригинала.');
      return;
    }
  }

  write(fields:object){
    if(this.blocked || !this.uid)return;
    try {
      localStorage.setItem(this.key,JSON.stringify({...fields,ownerUid:this.uid,recipeId:this.recipeId}));
      this.warning.set('');
    } catch {this.warning.set('Локалната чернова не можа да се запази.');}
  }

  remove(){
    if(this.blocked || !this.uid)return;
    try {localStorage.removeItem(this.key);this.warning.set('');}
    catch {this.warning.set('Локалната чернова не може да бъде премахната.');}
  }
}
