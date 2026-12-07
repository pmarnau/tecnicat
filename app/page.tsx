"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {useEffect,useState} from 'react';
import App from "@/components/app";
import AcceptInvitation from './auth/confirm/page';
import {invitationToken} from '@/lib/invitation-token';
export default function Page(){
 useLanguage();

 const [invitation,setInvitation]=useState<boolean|null>(null);
 useEffect(()=>setInvitation(!!invitationToken(window.location.hash)),[]);
 if(invitation===null)return localize(<p>Carregant TECNICAT…</p>);
 return localize(invitation?<AcceptInvitation/>:<App/>);
}
