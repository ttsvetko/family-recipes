import {Countdown} from './countdown';

export class CookingSession {
  readonly clock=new Countdown();
  private readonly key:string;
  constructor(id:string){this.key='family-recipes.cooking.'+id;}

  restore(steps:readonly {id:string}[]){
    try {
      const state=JSON.parse(sessionStorage.getItem(this.key)??'null');
      if(!state)return 0;
      const index=Math.max(0,steps.findIndex(step=>step.id===state.step));
      if(!Number.isInteger(state.duration)||state.duration<1||state.duration>86400||
        !Number.isFinite(state.remaining)||state.remaining<0||state.remaining>state.duration*1000||
        !Number.isFinite(state.deadline)||state.deadline<0||state.deadline>Date.now()+state.duration*1000)return index;
      this.clock.reset(state.duration);
      this.clock.remaining=state.remaining;
      this.clock.deadline=state.deadline;
      this.clock.tick();
      return index;
    } catch {return 0;}
  }

  save(step:string){
    try {sessionStorage.setItem(this.key,JSON.stringify({...this.clock,step}));}
    catch { /* Continue without session persistence. */ }
  }
}
