import {render} from '../../testing/render';
import {it,expect} from 'vitest';
import {ImportWarningsComponent} from './import-warnings.component';

it('shows each warning as text and removes empty warnings',()=>{
  const {fixture,element}=render(ImportWarningsComponent);
  fixture.componentRef.setInput('messages',['<em>Провери</em>','Порции']);
  fixture.detectChanges();
  expect(element.querySelectorAll('li')).toHaveLength(2);
  expect(element.querySelector('em')).toBeNull();
  fixture.componentRef.setInput('messages',[]);
  fixture.detectChanges();
  expect(element.querySelector('aside')).toBeNull();
});
