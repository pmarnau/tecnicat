import type {Timetable} from './timetable';
/** Serializes edits against the last acknowledged revision; newer edits never get marked saved early. */
export class TimetableSaveQueue {
 current:Timetable|null=null;revision=0;saved:Timetable|null=null;running:Promise<void>|null=null;error='';
 constructor(private write:(data:Timetable,revision:number)=>Promise<number>,private changed:()=>void){}
 get dirty(){return this.current!==this.saved;}
 reset(data:Timetable|null,revision:number){this.current=this.saved=data;this.revision=revision;this.error='';this.changed();}
 update(data:Timetable){this.current=data;this.error='';this.changed();return this.flush();}
 flush(){if(this.running)return this.running;this.error='';
  const run=async()=>{try{while(this.current&&this.dirty){const snapshot=this.current;const revision=await this.write(snapshot,this.revision);this.revision=revision;this.saved=snapshot;this.changed();}}catch(e){this.error=(e as Error).message;}finally{this.running=null;this.changed();}};
  // Start after assigning running, even if a test writer resolves synchronously.
  this.running=Promise.resolve().then(run);this.changed();return this.running;
 }
}
