"use client";
import {useEffect,useState} from 'react';
import App from "@/components/app";
import AcceptInvitation from './auth/confirm/page';
import {invitationToken} from '@/lib/invitation-token';
export default function Page(){
 const [invitation,setInvitation]=useState<boolean|null>(null);
 useEffect(()=>setInvitation(!!invitationToken(window.location.hash)),[]);
 if(invitation===null)return <p>Carregant TECNICAT…</p>;
 return invitation?<AcceptInvitation/>:<App/>;
}
