import {describe,it,expect} from 'vitest';
import {normalizeAppearance,nextAppearance,schedulePage,decodeActivity,activityCommands} from './life-dashboard.mjs';
import {plannerEngine as E} from '../core.mjs';
describe('Everyday life dashboard state',()=>{
 it('validates independent appearance settings and rejects injected values',()=>{
  const a=normalizeAppearance({bg:'#abcdef',paper:'url(https://invalid.example)',sidebar:'#123456',accent:'#abcdef',heading:'classic',body:'unknown',size:20,theme:'custom'});
  expect(a.bg).toBe('#abcdef');expect(a.paper).toBe('#fffdf9');expect(a.sidebar).toBe('#123456');expect(a.heading).toBe('classic');expect(a.body).toBe('modern');expect(a.size).toBe(20);
  expect(normalizeAppearance({size:100}).size).toBe(16);
 });
 it('cycles ten complete themes in order and preserves typography',()=>{
  let a=normalizeAppearance({heading:'classic',body:'mono',size:20});
  const first=a,seen=new Set([a.theme]);
  for(let i=0;i<9;i++){a=nextAppearance(a);expect(seen.has(a.theme)).toBe(false);seen.add(a.theme);expect(a.heading).toBe('classic');expect(a.body).toBe('mono');expect(a.size).toBe(20)}
  expect(seen.size).toBe(10);expect(nextAppearance(a)).toEqual(first);
  expect(nextAppearance({theme:'custom'}).theme).toBe('ivory');
 });
 it('uses valid existing notes pages and rejects invalid dates',()=>{
  expect(E.validPage(schedulePage('2027-06-12'))).toBe(true);
  for(const day of ['2027-02-29','2026-12-16','2027-13-01','bad'])expect(()=>schedulePage(day)).toThrow();
 });
 it('keeps separate day activities in the existing validated engine',()=>{
  const day=schedulePage('2027-06-12'),other=schedulePage('2027-06-13');
  const task={id:'life-meal-1',text:JSON.stringify({type:'meal',title:'Lunch',time:'12:30'}),done:false};
  let state=E.apply(E.createState('everyday'),{type:'task-upsert',page:day,task});
  expect(decodeActivity(state.pages[day].tasks[0])).toEqual({id:task.id,type:'meal',title:'Lunch',time:'12:30',done:false});
  expect(state.pages[other]).toBeUndefined();
  state=E.apply(state,{type:'task-upsert',page:day,task:{...task,done:true}});
  expect(decodeActivity(state.pages[day].tasks[0]).done).toBe(true);
  state=E.apply(state,{type:'task-remove',page:day,id:task.id});expect(state.pages[day].tasks).toEqual([]);
 });
 it('moves an activity without changing its ID or completion and rejects duplicates',()=>{
  const from='2027-06-12',to='2027-06-13',id='life-edit-1';
  const original={id,type:'workout',title:'Walk',time:'09:00',done:true};
  let state=E.createState('everyday');
  for(const cmd of activityCommands(state,from,from,original))state=E.apply(state,cmd);
  const updated={...original,title:'Walk outside',time:'10:00'};
  const commands=activityCommands(state,from,to,updated);
  expect(commands).toHaveLength(2);
  for(const cmd of commands)state=E.apply(state,cmd);
  expect(state.pages[schedulePage(from)].tasks).toEqual([]);
  expect(decodeActivity(state.pages[schedulePage(to)].tasks[0])).toEqual(updated);
  expect(()=>activityCommands(state,from,to,original)).toThrow();
  expect(()=>activityCommands(state,to,'2027-02-30',updated)).toThrow();
  let duplicate=E.apply(state,{type:'task-upsert',page:schedulePage(from),task:state.pages[schedulePage(to)].tasks[0]});
  expect(()=>activityCommands(duplicate,from,to,updated)).toThrow();
 });
 it('does not interpret unrelated or malformed task data',()=>{
  expect(decodeActivity({id:'unrelated',text:'{"type":"meal","title":"Lunch","time":"12:30"}'})).toBeNull();
  expect(decodeActivity({id:'life-1',text:'{"type":"workout","title":"Run","time":"28:00"}'})).toBeNull();
 });
});

describe('Dashboard motion preferences',()=>{
 it('defaults to device preference and rejects unknown values',()=>{
  expect(normalizeAppearance(null).motion).toBe('system');
  expect(normalizeAppearance({motion:'invalid'}).motion).toBe('system');
 });
 it('preserves valid motion preferences when changing themes',()=>{
  for(const motion of ['system','soft','off']){
   expect(normalizeAppearance({motion}).motion).toBe(motion);
   expect(nextAppearance({motion}).motion).toBe(motion);
  }
 });
});
