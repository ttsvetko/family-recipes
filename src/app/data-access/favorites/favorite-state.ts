import {computed, effect, inject, Injectable, signal} from '@angular/core';
import {AuthService} from '../../core/auth/auth.service';
import {FavoriteService} from './favorite.service';

@Injectable({providedIn:'root'})
export class FavoriteState {
  private readonly auth = inject(AuthService);
  private readonly store = inject(FavoriteService);
  private readonly account = computed(() => this.auth.isAuthorized() ? this.auth.currentUser()?.uid : undefined);
  private readonly session = computed(() => ({
    uid:this.account(),
    ids:signal(new Set<string>()),
    pending:signal(new Set<string>()),
    ready:signal(false),
    error:signal('')
  }));
  readonly ids = computed(() => this.session().ids());
  readonly error = computed(() => this.session().error());
  readonly ready = computed(() => this.session().ready());
  busy(id:string) { return !this.ready() || this.session().pending().has(id); }

  constructor() {
    effect(() => { void this.load(); });
  }

  async load() {
    const state = this.session();
    if (!state.uid) return;
    state.error.set('');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const ids = await Promise.race([this.store.list(state.uid),new Promise<never>((_,reject)=>{
        timeout=setTimeout(reject,15000);
      })]);
      state.ids.set(new Set(ids));
      state.ready.set(true);
    } catch { state.error.set('Любимите не могат да се заредят.'); }
    finally { clearTimeout(timeout); }
  }

  async toggle(id:string) {
    const state=this.session();
    if (!state.uid || this.busy(id)) return;
    state.pending.update(set=>new Set(set).add(id));
    state.error.set('');
    try {
      const remove=state.ids().has(id);
      if (remove) await this.store.remove(state.uid,id);
      else await this.store.add(state.uid,id);
      state.ids.update(current=>{
        const next=new Set(current);
        if(remove) next.delete(id);
        else next.add(id);
        return next;
      });
    } catch { state.error.set('Промяната в любими не е записана. Опитайте отново.'); }
    finally { state.pending.update(current=>{const next=new Set(current);next.delete(id);return next;}); }
  }
}
