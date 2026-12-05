'use client';
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid,Legend} from 'recharts';
import {euro} from '@/lib/money';
export default function BalanceChart({data,expenses=false}:{data:Record<string,string|number>[];expenses?:boolean}){
 return <ResponsiveContainer width="100%" height="100%"><BarChart data={data} barGap={6} barCategoryGap="22%"><CartesianGrid vertical={false} stroke="#eef0f3"/><XAxis dataKey="name"/><YAxis/><Tooltip formatter={(value:any)=>euro(Number(value)*100)}/>{expenses?<Bar dataKey="Euros" fill="#8a9eea"/>:<><Legend/><Bar dataKey="Ingressos" fill="#687bdb" radius={[6,6,0,0]} barSize={48}/><Bar dataKey="Despeses" fill="#c9a184" radius={[6,6,0,0]} barSize={48}/></>}</BarChart></ResponsiveContainer>;
}
