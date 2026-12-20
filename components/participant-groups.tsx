'use client';
import {Users} from 'lucide-react';
import {groupParticipants,participantGroupLevels,type GroupParticipant} from '@/lib/participant-groups';
import type {Reg} from '@/lib/money';
import {localize,useLanguage} from './language';
function Names({rows}:{rows:GroupParticipant[]}){useLanguage();return localize(<ul className="participant-group-list">{rows.map(p=><li key={p.id}><span translate="no">{p.name}</span><span className="participant-level">{p.level!==null?<>Nivell {p.level}</>:p.levelText?<span translate="no">{p.levelText}</span>:'Sense nivell'}</span></li>)}</ul>);}
export function ParticipantGroups({rows}:{rows:Reg[]}){
 useLanguage();const {groups,unassigned}=groupParticipants(rows);
 return localize(<section className="participant-groups" aria-label="Grups per nivell"><div className="participant-groups-heading"><Users size={20}/><h2>Grups per nivell</h2></div><div className="participant-groups-grid">{groups.map((participants,i)=><article className={'panel participant-group-card participant-group-tone-'+i} key={i}><header className="participant-group-header"><div><h3>Grup {i+1}</h3><p>Nivells {participantGroupLevels[i].join(', ')}</p></div><span className="participant-group-count" aria-label="Nombre de patinadores">{participants.length}</span></header>{participants.length?<Names rows={participants}/>:<p className="participant-group-empty">Encara no hi ha patinadores en aquest grup.</p>}</article>)}</div>{unassigned.length>0&&<article className="panel participant-group-card participant-group-unassigned"><header className="participant-group-header"><div><h3>Nivell per revisar</h3></div><span className="participant-group-count">{unassigned.length}</span></header><Names rows={unassigned}/></article>}</section>);
}
