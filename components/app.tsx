"use client";
import {apiFetch as fetch,appPath,apiBase,connectGoogle,downloadExport} from '@/lib/api-client';
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Wallet,
  ClipboardCheck,
  Receipt,
  Clock,
  Info,
  ChartNoAxesCombined,
  Cloud,
  Settings,
  Menu,
  Search,
  Plus,
  ChevronDown,
  Check,
  Download,
  RefreshCw,
  LogOut,
  ArrowUpRight,
  PanelLeftClose,
} from "lucide-react";
import dynamic from "next/dynamic";
const BalanceChart=dynamic(()=>import("./balance-chart"),{ssr:false,loading:()=> <p role="status">Carregant el gràfic…</p>});
import {EventMaterials} from "./event-materials";
import {MobilePager,useMobileList} from "./mobile-list";
import { browserDB, configured } from "@/lib/supabase";
import {
  euro,
  cents,
  balance,
  state,
  type Reg,
  type Pay,
  type Expense,
} from "@/lib/money";
import { demoEvents, demoRegs, demoPayments, demoExpenses } from "@/lib/demo";
import { coachCount, benefitPerCoach } from "@/lib/team";
import { orderRoster } from "@/lib/roster-order";
import { SimplePricing } from "./simple-pricing";
import { parseSchedule, scheduleHours, timeOptions } from "@/lib/event-schedule";
import { ParticipantDiscount } from "./participant-discount";
import { CashChange } from "./cash-change";
import { TeamAccess } from "./team-access";
import { RegistrationRoster } from "./registration-roster";
import { RegistrationImport } from "./registration-import";
import { AUTO_MAPPING } from "@/lib/registration-template";
import { MappingEditor, PricingEditor } from "./editors";
import { allRows } from "@/lib/paginate";
import { loadQueue, saveQueue, withQueueLock, type Pending } from "@/lib/queue";
type Event = (typeof demoEvents)[number];
type Member = { role: string; org_id: string };
type Attendance = { registration_id: string; session: string; status: string };
const sections = [
  ["Tecnificacions", CalendarDays],
  ["Inscripcions", Users],
  ["Pagaments", Wallet],
  ["Despeses", Receipt],
  ["Horaris", Clock],
  ["Info", Info],
  ["Balanç econòmic", ChartNoAxesCombined],
  ["Google i importacions", Cloud],
  ["Configuració", Settings],
] as const;
const statusLabel: Record<string, string> = {
  preparacion: "En preparació",
  abiertas: "Inscripcions obertes",
  cerradas: "Inscripcions tancades",
  en_curso: "En curs",
  finalizada: "Finalitzada",
  cancelada: "Cancel·lada",
};
const paymentLabel: Record<string, string> = {
  pendiente: "Pendent",
  pagado: "Pagat",
  parcial: "Parcial",
  gratuita: "Gratuïta",
  cancelada: "Cancel·lada",
};
const attendanceLabel: Record<string, string> = {
  pendiente: "Per arribar",
  presente: "Present",
  ausente: "Absent",
};
const methodLabel: Record<string, string> = {
  cash: "Efectiu",
  card: "Targeta",
  transfer: "Transferència",
};
const personalLabel: Record<string, string> = {
  email: "Correu electrònic",
  guardian: "Tutor legal",
  phone: "Telèfon",
  birth: "Data de naixement",
  consent: "Autoritzacions",
};
function errorInCatalan(message: string) {
  const messages: Record<string, string> = {
    "Acceso denegado": "Accés denegat",
    "No autorizado": "No autoritzat",
    "Caja cerrada": "La caixa està tancada",
    "Aforo completo": "Aforament complet",
    "Importe inválido o saldo ya cobrado":
      "L’import no és vàlid o ja s’ha cobrat",
    "Clave de idempotencia reutilizada":
      "Aquest intent de cobrament ja existeix amb altres dades",
    "Conecta una cuenta de Google": "Connecta un compte de Google",
    "Vincula primero una hoja": "Vincula primer un full",
    "Evento cerrado para importación":
      "Aquesta tecnificació està tancada per a importacions",
  };
  for (const [a, b] of Object.entries(messages))
    message = message.replaceAll(a, b);
  return message;
}
const blankEvent = {
  name: "",
  date: "",
  time: "",
  season: "",
  location: "",
  description: "",
  coaches: "",
  capacity: 80,
  price: "35",
  status: "preparacion",
  poster_url: "",
  pricing: '{"mode":"fixed"}',
};
export default function App() {
  const [tab, setTab] = useState("Tecnificacions"),
    [mobile, setMobile] = useState(false),
    [reception, setReception] = useState(false),
    [uid, setUid] = useState(""),
    [member, setMember] = useState<Member | null>(null),
    [ready, setReady] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [registrationMenu,setRegistrationMenu]=useState<{r:Reg;x:number;y:number}|null>(null);
  const [deleteReg,setDeleteReg]=useState<Reg|null>(null);
  const openRegistrationMenu = (e: React.MouseEvent, r: Reg) => {
    if (!admin) return;
    e.preventDefault();
    setRegistrationMenu({r,x:Math.min(e.clientX,window.innerWidth-260),y:Math.min(e.clientY,window.innerHeight-80)});
  };
  const [discountReg,setDiscountReg]=useState<Reg|null>(null);
  const mappingStep = useRef<HTMLDivElement>(null);
  const [selectionSaved, setSelectionSaved] = useState(false);
  const [arrivalOrder,setArrivalOrder]=useState<Record<string,any>>({});
  const [coachBalance,setCoachBalance]=useState<ReturnType<typeof balance>|null>(null);
  const [totals, setTotals] = useState<any[]>([]);
  const [autoSync, setAutoSync] = useState(true),
    [syncing, setSyncing] = useState(false),
    [syncError, setSyncError] = useState("");
  const [events, setEvents] = useState<Event[]>([]),
    [eventId, setEventId] = useState(""),
    [regs, setRegs] = useState<Reg[]>([]),
    [payments, setPayments] = useState<Pay[]>([]),
    [expenses, setExpenses] = useState<Expense[]>([]),
    [attendance, setAttendance] = useState<Attendance[]>([]),
    [link, setLink] = useState<any>(null),
    [closure, setClosure] = useState<any>(null),
    [audit, setAudit] = useState<any[]>([]);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("todos"),
    [season, setSeason] = useState("todos"),
    [year, setYear] = useState("todos"),
    [eventFilter, setEventFilter] = useState("todos"),
    [sort, setSort] = useState("arrival"),
    [showClub] = useState(false),
    [session] = useState("general"),
    [pending, setPending] = useState<Pending[]>([]);
  const [editEvent, setEditEvent] = useState<string | null>(null),
    [eventForm, setEventForm] = useState(blankEvent),
    [payReg, setPayReg] = useState<Reg | null>(null),
    [payAmount, setPayAmount] = useState(""),
    [cash, setCash] = useState(""),
    [method, setMethod] = useState("cash"),
    [refund, setRefund] = useState(false),
    [payReason, setPayReason] = useState("Cobrament de la inscripció"),
    [arrive] = useState(false),
    [detail, setDetail] = useState<Reg | null>(null),
    [sensitive, setSensitive] = useState<any>(null);
  const [expenseForm, setExpenseForm] = useState({
      concept: "",
      category: "Entrenadors",
      planned: "0",
      actual: "0",
      paid: "0",
      method: "transfer",
      date: new Date().toISOString().slice(0, 10),
      vendor: "",
    }),
    [expenseId, setExpenseId] = useState<string | null>(null);
  const [mapping, setMapping] = useState(
      JSON.stringify(AUTO_MAPPING),
    ),
    [source, setSource] = useState("inscripcions-invierno-2026"),
    [file, setFile] = useState<File | null>(null),
    [sheet, setSheet] = useState(""),
    [range, setRange] = useState("A1:AZ5001"),
    [folder, setFolder] = useState(""),
    [formId, setFormId] = useState(""),
    [formQuestions, setFormQuestions] = useState<any[]>([]),
    [resources, setResources] = useState<any[]>([]),
    [nextPage, setNextPage] = useState(""),
    [resourceSearch, setResourceSearch] = useState(""),
    [selectedResourceName, setSelectedResourceName] = useState(""),
    [staffUser, setStaffUser] = useState(""),
    [staffRole, setStaffRole] = useState("coach");
  const demo = !configured(),
    admin = demo || member?.role === "admin",
    coach = member?.role === "coach",
    canSeeBalance = admin || coach,
    cashier = admin || member?.role === "cashier",
    selected = events.find((e) => e.id === eventId),
    b = (coach && coachBalance ? coachBalance : balance(regs, payments, expenses));
  const insideEvent = ![
    "Tecnificacions",
    "Balanç general",
    "Configuració",
  ].includes(tab);
  function enterEvent(id: string, section = "Inscripcions") {
    setEventId(id);
    setTab(section);
    setMobile(false);
    setReception(false);
    setQuery("");
    setFilter("todos");
    setDetail(null);
    setError("");
    setMessage("");
  }

  const run = async (fn: () => Promise<void>) => {
    if (demo) {
      setError(
        "Aquesta vista conté dades de prova. Cal configurar la connexió per desar canvis reals.",
      );
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(
        errorInCatalan(
          e instanceof Error ? e.message : String((e as any)?.message || e),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (tab === "Resum" || tab === "Assistència") setTab("Inscripcions");
  }, [tab]);
  const paid = (id: string) =>
    payments
      .filter((p) => p.registration_id === id)
      .reduce((a, p) => a + p.amount_cents, 0);
  const refresh = useCallback(async () => {
    if (demo) {
      setEvents(demoEvents);
      setRegs(demoRegs);
      setPayments(demoPayments);
      setExpenses(demoExpenses);
      setEventId(demoEvents[0].id);
      setTotals(
        demoEvents.map((event) => ({
          event,
          ...balance(
            demoRegs.filter((r) => r.event_id === event.id),
            demoPayments.filter((p) => p.event_id === event.id),
            demoExpenses.filter((e) => e.event_id === event.id),
          ),
          count: demoRegs.filter((r) => r.event_id === event.id).length,
        })),
      );
      setReady(true);
      return;
    }
    const db = browserDB();
    const {
      data: { user },
    } = await db.auth.getUser();
    setUid(user?.id || "");
    if (!user) {
      setReady(true);
      return;
    }
    const { data: m, error: me } = await db
      .from("memberships")
      .select("*")
      .eq("user_id", user.id)
      .single();
    if (me) {
      setError(
        "El teu compte necessita una organització i un rol assignats per l’administrador.",
      );
      setReady(true);
      return;
    }
    setMember(m);
    const { data: ev, error: e } = await db
      .from("events")
      .select("*")
      .order("date", { ascending: false });
    if (e) throw e;
    setEvents(ev || []);
    setEventId((v) => v || ev?.[0]?.id || "");
    setPending(loadQueue(user.id));
    setReady(true);
  }, [demo]);
  const visit = useRef<{user:string;id:string}|null>(null);
  useEffect(() => {
    if (!uid || member?.role !== "coach" || demo) {visit.current=null;return;}
    if(visit.current?.user!==uid)visit.current={user:uid,id:crypto.randomUUID()};
    const id=visit.current.id;
    let stopped=false,timer:ReturnType<typeof setTimeout>;
    const record=async()=>{try{const {error}=await browserDB().rpc("record_coach_visit",{p_visit:id});if(error)throw error;}catch{if(!stopped)timer=setTimeout(record,15000);}};
    void record();return()=>{stopped=true;clearTimeout(timer);};
  },[uid,member?.role,demo]);
  useEffect(()=>{
    if(tab!=="Configuració"||member?.role!=="admin"||demo)return;
    let stopped=false;
    const load=async()=>{const {data,error}=await browserDB().rpc("team_access_history");if(!stopped){if(error)setError(error.message);else setAudit(data||[]);}};
    void load();const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},15000);
    return()=>{stopped=true;clearInterval(timer);};
  },[tab,member?.role,demo]);
  const refreshEvent = useCallback(async () => {
    if (!eventId) return;
    if (demo) {
      setRegs(demoRegs.filter((r) => r.event_id === eventId));
      setPayments(demoPayments.filter((p) => p.event_id === eventId));
      setExpenses(demoExpenses.filter((e) => e.event_id === eventId));
      setAttendance([]);
      return;
    }
    if (!uid || !member) return;
    const db = browserDB();
    const queries = [
      allRows((a, b) =>
        member?.role === "coach"
          ? db.rpc("participant_roster", { p_event: eventId }).range(a, b)
          : db
              .from("registrations")
              .select("*")
              .eq("event_id", eventId)
              .order("created_at").order("id")
              .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("payments")
          .select("*")
          .eq("event_id", eventId)
          .order("id")
          .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("expenses")
          .select("*")
          .eq("event_id", eventId)
          .order("id")
          .range(a, b),
      ),
      allRows((a, b) =>
        db
          .from("attendance")
          .select("*")
          .eq("event_id", eventId)
          .order("registration_id")
          .order("session")
          .range(a, b),
      ),
      db.from("google_links").select("*").eq("event_id", eventId),
      db.from("cash_closures").select("*").eq("event_id", eventId),
      member.role === "admin" ? db.rpc("team_access_history") : Promise.resolve({data:[],error:null}),
      db.rpc("registration_arrival_order", {p_event:eventId}),
      ...(member?.role === "coach" ? [db.rpc("coach_event_balance",{p_event:eventId})] : []),
    ];
    const results = await Promise.all(queries);
    for (const r of results.slice(4) as any[]) if (r.error) throw r.error;
    setCoachBalance(member?.role === "coach" ? (results[8] as any)?.data || null : null);
    setArrivalOrder(Object.fromEntries(((results[7] as any).data || []).map((r:any) => [r.id,r])));
    setRegs(results[0] as Reg[]);
    setPayments(results[1] as Pay[]);
    setExpenses(results[2] as Expense[]);
    setAttendance(results[3] as Attendance[]);
    const l = (results[4] as any).data?.[0];
    setLink(l || null);
    setClosure((results[5] as any).data?.[0] || null);
    setAudit((results[6] as any).data || []);
    if (member?.role === "admin") {
      const [allRegs, allPays, allExpenses] = await Promise.all([
        allRows((a, b) =>
          db.from("registrations").select("*").order("id").range(a, b),
        ),
        allRows((a, b) =>
          db.from("payments").select("*").order("id").range(a, b),
        ),
        allRows((a, b) =>
          db.from("expenses").select("*").order("id").range(a, b),
        ),
      ]);
      setTotals(
        events.map((event) => ({
          event,
          ...balance(
            allRegs.filter((r) => r.event_id === event.id),
            allPays.filter((p) => p.event_id === event.id),
            allExpenses.filter((e) => e.event_id === event.id),
          ),
          count: allRegs.filter((r) => r.event_id === event.id && !r.app_deleted && !r.source_removed).length,
        })),
      );
    }
    if (l) {
      setSheet(l.sheet_id);
      setRange(l.range);
      setFolder(l.folder_id || "");
      setFormId(l.form_id || "");
      setMapping(JSON.stringify(l.mapping));
      setSource(l.source_namespace);
    }
  }, [demo, eventId, member?.role, events, uid]);
  useEffect(() => {
    refresh().catch((e) => {
      setError(e.message);
      setReady(true);
    });
  }, [refresh]);
  useEffect(() => {
    setSheet(""); setFormId(""); setFolder(""); setRange("A1:AZ5001");
    setSource(`tecnificacio-${eventId}`);
    setMapping(JSON.stringify(AUTO_MAPPING));
    setFormQuestions([]); setResources([]); setNextPage("");
    setSelectedResourceName(""); setResourceSearch(""); setLink(null); setSelectionSaved(false);
    if (uid && eventId) {
      try {
        const draft = JSON.parse(localStorage.getItem(`google-file:${uid}:${eventId}`) || "null");
        if (draft) {
          setSheet(draft.sheet || ""); setFormId(draft.formId || "");
          setFolder(draft.folder || ""); setRange(draft.range || "A1:AZ5001");
          setSelectedResourceName(draft.name || ""); setSelectionSaved(true);
        }
      } catch { /* An unreadable local draft must not prevent opening the event. */ }
    }
  }, [eventId, uid]);
  useEffect(() => {
    refreshEvent().catch((e) => setError(e.message));
    if (demo || !eventId || !uid || !member) return;
    const db = browserDB(),
      channel = db.channel("event-" + eventId);
    ["registrations", "payments", "attendance", "expenses"].forEach((table) =>
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `event_id=eq.${eventId}`,
        },
        () => {
          refreshEvent().catch((e) => setError(e.message));
        },
      ),
    );
    channel.subscribe((status: string) => {
      if (status === "CHANNEL_ERROR")
        setError(
          "No s’ha pogut actualitzar en temps real. Actualitza les dades abans de cobrar.",
        );
    });
    return () => {
      db.removeChannel(channel);
    };
  }, [demo, eventId, refreshEvent, uid, member?.role]);
  useEffect(() => {
    if (
      demo ||
      !admin ||
      !autoSync ||
      !eventId ||
      !link ||
      !insideEvent ||
      !selected ||
      selected.archived ||
      ["finalizada", "cancelada"].includes(selected.status)
    )
      return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const sync = async () => {
      if (stopped) return;
      if (document.visibilityState !== "visible" || !navigator.onLine) {
        timer = setTimeout(sync, 60000);
        return;
      }
      setSyncing(true);
      try {
        const response = await fetch("/api/google/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: eventId, automatic: true }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok)
          throw Error(data.error || "No s’ha pogut sincronitzar");
        if (!stopped) {
          setSyncError("");
          await refreshEvent();
        }
      } catch (e) {
        if (!stopped)
          setSyncError(
            e instanceof Error ? e.message : "No s’ha pogut sincronitzar",
          );
      } finally {
        if (!stopped) {
          setSyncing(false);
          timer = setTimeout(sync, 60000);
        }
      }
    };
    timer = setTimeout(sync, 60000);
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    demo,
    admin,
    autoSync,
    eventId,
    Boolean(link),
    insideEvent,
    selected?.status,
    selected?.archived,
    refreshEvent,
  ]);
  useEffect(() => {
    setSort("arrival"); setFilter("todos"); setQuery("");
  }, [tab,eventId,reception]);
  useEffect(() => {
    if (!expenseId && selected?.date) setExpenseForm(current => ({...current,date:selected.date}));
  }, [eventId,selected?.date,expenseId]);
  useEffect(() => { setExpenseId(null); setExpenseForm(current => ({...current,concept:"",planned:"0",actual:"0",paid:"0"})); }, [eventId]);
  async function replay() {
    if (demo || !uid) return;
    return withQueueLock(uid, async () => {
      const db = browserDB();
      const {
        data: { user },
      } = await db.auth.getUser();
      if (user?.id !== uid)
        throw Error(
          "Inicia la sessió amb el compte que va registrar els cobraments pendents",
        );
      let queue = loadQueue(uid);
      for (const item of [...queue]) {
        const { error } = await db.rpc("record_payment", {
          p_registration: item.registration,
          p_request: item.id,
          p_amount: item.amount,
          p_method: item.method,
          p_reason: item.reason,
          p_attend: item.attend,
        });
        if (error) {
          queue = queue.map((q) =>
            q.id === item.id ? { ...q, error: error.message } : q,
          );
          saveQueue(uid, queue);
          setPending(queue);
          throw Error("Cobrament pendent de revisió: " + error.message);
        }
        queue = queue.filter((q) => q.id !== item.id);
        saveQueue(uid, queue);
        setPending(queue);
      }
      await refreshEvent();
    });
  }
  useEffect(() => {
    const on = () => {
      replay().catch((e) => setError(e.message));
    };
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, [uid, eventId]);
  const visibleEvents = events.filter(
    (e) =>
      (season === "todos" || e.date.slice(0,4) === season) &&
      (year === "todos" || e.date.startsWith(year)) &&
      (eventFilter === "todos" ||
        (eventFilter === "archivadas"
          ? e.archived
          : e.status === eventFilter && !e.archived)),
  );
  const visibleRegs = regs.filter(r => !r.app_deleted && !r.source_removed);
  const rows = orderRoster(visibleRegs
    .filter(
      (r) =>
        (r.name + " " + r.club)
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()) &&
        (!cashier ||
          filter === "todos" ||
          state(r.due_cents, paid(r.id), r.cancelled) === filter),
    )
    .sort((a, c) =>
      sort === "pending"
        ? c.due_cents - paid(c.id) - (a.due_cents - paid(a.id))
        : sort === "level" ? a.modality.localeCompare(c.modality, "ca", {numeric:true})
        : sort === "arrival" ? 0
        : a.name.localeCompare(c.name),
    ), sort, arrivalOrder);
  const visibleTotals = totals.filter((t) =>
    visibleEvents.some((e) => e.id === t.event.id),
  );
  const sum = (key: string) =>
    visibleTotals.reduce((s, t) => s + (t[key] || 0), 0);
  const expenseCategories = [...new Set(expenses.filter(e=>e.actual_cents>0).map(e=>e.category))].map(category=>({name:category,Euros:expenses.filter(e=>e.category===category).reduce((sum,e)=>sum+e.actual_cents,0)/100}));
  const technicians = coachCount(selected?.coaches);
  const perTechnician = benefitPerCoach(b.economic, technicians);
  const balanceDetails = [
    ["Benefici previst",euro(b.forecast)],
    ["Benefici actual",euro(b.economic)],
    ["Marge actual",b.margin===null?"—":b.margin.toFixed(1)+"%"],
    ["Ingrés mitjà per participant",euro(b.average)],
    ["Cost mitjà per participant",euro(b.cost)],
    ["Punt d’equilibri",b.breakEven===null?"No es pot calcular":b.breakEven+(b.breakEven===1?" inscripció":" inscripcions")],
  ];
  const metrics = [
    ["Ingressos previstos", euro(b.expected)],
    ["Cobrat", euro(b.collected)],
    ["Pendent", euro(b.outstanding)],
    [
      canSeeBalance ? "Benefici actual" : "Recaptació",
      canSeeBalance
        ? euro(b.economic)
        : (b.expected ? Math.round((b.collected / b.expected) * 100) : 0) + "%",
    ],
    ...(canSeeBalance ? [
      ["Despeses", euro(b.actual)],
      ["Benefici per tècnic", perTechnician === null ? "—" : euro(perTechnician), technicians ? `Repartiment entre ${technicians} ${technicians === 1 ? "tècnic" : "tècnics"}` : "Indica el nombre d’entrenadors"],
    ] : []),
  ];
  async function api(url: string, body?: any) {
    const res = await fetch(
      url,
      body instanceof FormData
        ? { method: "POST", body }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body || {}),
          },
    );
    const data = await res.json();
    if (!res.ok) throw Error(data.error || "Error");
    return data;
  }
  async function saveEvent() {
    const db = browserDB();
    const teamSize = coachCount(eventForm.coaches);
    if (!teamSize) throw Error("Indica un nombre d’entrenadors entre 1 i 100.");
    const options = JSON.parse(eventForm.pricing).discountOptions || [];
    if (options.some((o:any) => !o.category?.trim() || !Number.isSafeInteger(o.amount) || o.amount<0 || (o.category==="Club" && o.amount>0 && !o.name?.trim()))) throw Error("Revisa la categoria, l’import i el nom del club dels descomptes.");
    const timetable = parseSchedule(eventForm.time);
    if (!scheduleHours(timetable.start,timetable.end)) throw Error("Tria una hora de final posterior a l’hora d’inici.");
    const data = {
      ...eventForm,
      season: eventForm.date.slice(0,4),
      coaches: String(teamSize),
      org_id: member!.org_id,
      price_cents: cents(eventForm.price),
      capacity: Number(eventForm.capacity),
      pricing: {...JSON.parse(eventForm.pricing),mode:"fixed"},
    } as any;
    delete data.price;
    if (
      !data.name.trim() ||
      !data.date ||
      !Number.isInteger(data.capacity) ||
      data.capacity < 1
    )
      throw Error("Revisa el nom, la data i l’aforament");
    const res =
      editEvent === "new"
        ? await db.from("events").insert(data)
        : await db.from("events").update(data).eq("id", editEvent);
    if (res.error) throw res.error;
    setEditEvent(null);
    await refresh();
    setMessage("Tecnificació desada");
  }
  function openEvent(e?: Event) {
    setEditEvent(e?.id || "new");
    setEventForm(
      e
        ? {
            ...blankEvent,
            ...e,
            coaches: String(coachCount(e.coaches) || ""),
            price: String(e.price_cents / 100),
            pricing: JSON.stringify(e.pricing),
          }
        : blankEvent,
    );
  }
  async function duplicate(e: Event) {
    const { id, ...copy } = e;
    const { error } = await browserDB()
      .from("events")
      .insert({
        ...copy,
        name: e.name + " · còpia",
        status: "preparacion",
        archived: false,
        privacy_locked: false,
        created_at: new Date().toISOString(),
      });
    if (error) throw error;
    await refresh();
  }
  async function archiveEvent(event: Event) {
    const { error } = await browserDB()
      .from("events")
      .update({ archived: !event.archived })
      .eq("id", event.id);
    if (error) throw error;
    setEditEvent(null);
    await refresh();
    setMessage(
      event.archived ? "Tecnificació recuperada" : "Tecnificació arxivada",
    );
  }
  const isAbsent = (id: string) =>
    attendance.some(
      (a) =>
        a.registration_id === id &&
        a.session === "general" &&
        a.status === "ausente",
    );
  async function toggleAbsent(r: Reg) {
    const status = isAbsent(r.id) ? "pendiente" : "ausente";
    if (demo) {
      setAttendance((current) => [
        ...current.filter(
          (a) => !(a.registration_id === r.id && a.session === "general"),
        ),
        { registration_id: r.id, session: "general", status },
      ]);
      return;
    }
    await run(async () => {
      const { error } = await browserDB().rpc("set_attendance", {
        p_registration: r.id,
        p_session: "general",
        p_status: status,
      });
      if (error) throw error;
      await refreshEvent();
    });
  }
  async function showDetail(r: Reg) {
    setDetail(r);
    setSensitive(null);
    if (!demo && admin) {
      const { data, error } = await browserDB()
        .from("sensitive")
        .select("data")
        .eq("registration_id", r.id)
        .single();
      if (error) throw error;
      setSensitive(data?.data);
    }
  }
  async function submitPayment() {
    if (!payReg) return;
    let amount = cents(payAmount) * (refund ? -1 : 1);
    if (!amount) throw Error("L’import ha de ser superior a zero");
    if (method === "cash" && !refund && cash && cents(cash) < amount)
      throw Error("L’efectiu entregat és insuficient");
    await withQueueLock(uid, async () => {
      const queue = loadQueue(uid);
      if (queue.some((q) => q.registration === payReg.id))
        throw Error(
          "Ja hi ha un cobrament pendent d’aquesta participant. Sincronitza’l abans de continuar.",
        );
      const item: Pending = {
        id: crypto.randomUUID(),
        user: uid,
        registration: payReg.id,
        amount,
        method,
        reason: payReason,
        attend: arrive,
      };
      queue.push(item);
      saveQueue(uid, queue);
      setPending(queue);
    });
    setPayReg(null);
    if (navigator.onLine) {
      await replay();
      setMessage("Cobrament confirmat.");
    } else
      setMessage(
        "Desat en aquest dispositiu. Es confirmarà quan es recuperi la connexió.",
      );
  }
  function startPayment(r: Reg) {
    setPayReg(r);
    setPayAmount(String(Math.max(0, r.due_cents - paid(r.id)) / 100));
    setCash("");
    setRefund(false);
    setPayReason("Cobrament de la inscripció");
  }
  async function csv() {
    const safe = (s: unknown) => {
      let v = String(s ?? "");
      if (/^[=+@\-\t\r]/.test(v)) v = "'" + v;
      return '"' + v.replaceAll('"', '""') + '"';
    };
    const text =
      "\ufeff" +
      [
        [
          "Nom",
          "Club",
          "Modalitat",
          ...(cashier ? ["Import en cèntims", "Abonat en cèntims"] : []),
        ],
        ...rows.map((r) => [
          r.name,
          r.club,
          r.modality,
          ...(cashier ? [r.due_cents, paid(r.id)] : []),
        ]),
      ]
        .map((row) => row.map(safe).join(";"))
        .join("\r\n");
    const url = URL.createObjectURL(
        new Blob([text], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = "inscripcions.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  useEffect(()=>{if(window.matchMedia('(max-width:760px)').matches)window.scrollTo({top:0});},[tab,eventId]);
  useEffect(()=>{
    if(!mobile&&!editEvent&&!payReg&&!detail&&!discountReg&&!deleteReg)return;
    const before=document.body.style.overflow;document.body.style.overflow='hidden';
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobile(false);};
    window.addEventListener('keydown',escape);
    return()=>{document.body.style.overflow=before;window.removeEventListener('keydown',escape);};
  },[mobile,editEvent,payReg,detail,discountReg,deleteReg]);
  const mobilePayments=useMobileList(rows,`${eventId}:${query}:${filter}:${sort}`);
  if (!ready)
    return (
      <main className="login">
        <p>Carregant TECNICAT…</p>
      </main>
    );
  if (!demo && !uid)
    return (
      <main className="login">
        <div className="login-card">
          <p className="eyebrow">GESTIÓ DE TECNIFICACIONS</p>
          <h1>Accés a TECNICAT</h1>
          <p>
            Accés de l’administrador. Si ets entrenador, obre l’enllaç privat que t’han compartit: només et demanarà el nom i cognoms.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const res=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:email,password})});
                const result=await res.json();
                if(!res.ok) throw Error(result.error);
                await refresh();
              });
            }}
          >
            <label>
              Usuari o correu electrònic
              <input
                type="text"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Contrasenya
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button disabled={busy}>Entrar</button>
          </form>
          {process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true" && <button
            className="secondary"
            onClick={() =>
              run(async () => {
                const { error } = await browserDB().auth.signInWithOAuth({
                  provider: "google",
                  options: { redirectTo: location.origin + appPath("auth/callback/") },
                });
                if (error) throw error;
              })
            }
          >
            Entrar amb Google
          </button>}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
      </main>
    );
  return (
    <div className={`shell ${reception ? "reception" : ""}`}>
      {mobile&&<button className="mobile-menu-shade" aria-label="Tancar el menú" onClick={()=>setMobile(false)}/>}
      <aside className={mobile ? "open" : ""}>
        <button className="mobile-menu-close secondary" onClick={()=>setMobile(false)}>Tancar menú ×</button>
        <nav className="workspace-nav" aria-label="Espai de treball">
          {admin && (
            <button
              className="create-event"
              onClick={() => {
                openEvent();
                setMobile(false);
              }}
            >
              <Plus size={18} />
              Nova tecnificació
            </button>
          )}
          <button
            className={tab === "Tecnificacions" ? "active" : ""}
            onClick={() => {
              setTab("Tecnificacions");
              setReception(false);
              setMobile(false);
            }}
          >
            <CalendarDays size={18} />
            Tecnificacions
          </button>
          <div className="sidebar-events">
            {events.map((event) => (
              <button
                key={event.id}
                className={
                  insideEvent && eventId === event.id
                    ? "active event-link"
                    : "event-link"
                }
                onClick={() => enterEvent(event.id)}
              >
                <span className="event-link-mark" />
                <span>
                  {event.name}
                  <small>
                    {new Date(event.date + "T12:00:00").toLocaleDateString(
                      "ca-ES",
                      { day: "numeric", month: "short", year: "numeric" },
                    )}
                  </small>
                </span>
              </button>
            ))}
          </div>
          {admin && (
            <button
              className={
                tab === "Balanç general"
                  ? "active global-balance"
                  : "global-balance"
              }
              onClick={() => {
                setTab("Balanç general");
                setReception(false);
                setMobile(false);
              }}
            >
              <ChartNoAxesCombined size={18} />
              Balanç econòmic general
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          {admin && (
            <button
              className="settings-link"
              onClick={() => {
                setTab("Configuració");
                setReception(false);
                setMobile(false);
              }}
            >
              <Settings size={17} />
              Configuració
            </button>
          )}
          <div className="profile">
            <span className="avatar">
              {admin ? "AD" : cashier ? "RE" : "EN"}
            </span>
            <div>
              <strong>
                {demo
                  ? "Compte de prova"
                  : admin
                    ? "Administració"
                    : cashier
                      ? "Recepció"
                      : "Entrenador"}
              </strong>
              <small>{demo ? "Dades fictícies" : member?.role}</small>
            </div>
            {!demo && (
              <button
                aria-label="Tancar la sessió"
                className="icon"
                onClick={() =>
                  run(async () => {
                    await browserDB().auth.signOut();
                    setUid("");
                    setMember(null);
                    setRegs([]);
                    setPayments([]);
                    setSensitive(null);
                  })
                }
              >
                <LogOut size={17} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="icon mobile-toggle"
            aria-label={mobile?"Tancar el menú":"Obrir el menú"}
            aria-expanded={mobile}
            onClick={() => setMobile(!mobile)}
          >
            <Menu />
          </button>
          <span>
            {insideEvent ? selected?.name : "Espai de treball"}{" "}
            <span className="slash">/</span>{" "}
            <strong>
              {tab === "Balanç general" ? "Balanç econòmic general" : tab}
            </strong>
          </span>

        </header>
        <main>
          {demo && (
            <div className="notice">
              Vista de prova · Dades fictícies. Els canvis reals encara no es
              desen.
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
              <button
                className="icon"
                aria-label="Tancar l’avís"
                onClick={() => setError("")}
              >
                ×
              </button>
            </div>
          )}
          {message && (
            <div className="success" role="status">
              {message}
            </div>
          )}
          {cashier && pending.length > 0 && (
            <div className="notice">
              <strong>{pending.length} cobraments encara sense confirmar</strong>
              <p>Encara no compten com a cobrats. Revisa els imports abans de tornar-los a intentar. Descartar un intent no elimina cap pagament confirmat.</p>
              <button disabled={busy} onClick={() => run(replay)}>
                Tornar a intentar els cobraments
              </button>
              {pending.map((p) => (
                <p key={p.id}>
                  {regs.find(r=>r.id===p.registration)?.name || "Inscripció d’una altra tecnificació"} · {euro(p.amount)} · {p.error ? "Últim intent: " + errorInCatalan(p.error) : "Esperant confirmació"}{" "}
                  <button
                    className="text-button"
                    onClick={() => {
                      if (
                        confirm(
                          "Descartar aquest intent local no anul·la cap cobrament confirmat. Has revisat l’historial?",
                        )
                      )
                        run(() =>
                          withQueueLock(uid, async () => {
                            const q = loadQueue(uid).filter(
                              (x) => x.id !== p.id,
                            );
                            saveQueue(uid, q);
                            setPending(q);
                          }),
                        );
                    }}
                  >
                    Descartar l’intent local
                  </button>
                </p>
              ))}
            </div>
          )}
          <div className="page-heading simple-heading">
            <div>
              <h1>
                {insideEvent
                  ? selected?.name
                  : tab === "Balanç general"
                    ? "Balanç econòmic general"
                    : tab}
              </h1>
              {insideEvent && selected && (
                <p>
                  {new Date(selected.date + "T12:00:00").toLocaleDateString(
                    "ca-ES",
                    { day: "numeric", month: "long", year: "numeric" },
                  )}{" "}
                  · {selected.location}
                </p>
              )}
            </div>
            {insideEvent && selected && admin && (
              <button className="secondary" onClick={() => openEvent(selected)}>
                Editar tecnificació
              </button>
            )}
          </div>
          {insideEvent && link && admin && !demo && (
            <div className="live-sync-status">
              <span>
                {syncing
                  ? "Actualitzant les inscripcions…"
                  : autoSync
                    ? "Actualització automàtica cada minut"
                    : "Actualització automàtica aturada"}
                {link.last_sync
                  ? " · Última importació: " +
                    new Date(link.last_sync).toLocaleTimeString("ca-ES")
                  : ""}
              </span>
              {syncError && (
                <span role="alert" className="sync-warning">
                  {syncError}
                </span>
              )}
            </div>
          )}
          {insideEvent && selected && (
            <><label className="mobile-section-picker">Apartat de la tecnificació<select aria-label="Apartat de la tecnificació" value={tab} onChange={e=>{setTab(e.target.value);setReception(false);}}>{sections.filter(([name])=>name!=="Tecnificacions"&&name!=="Configuració").filter(([name])=>coach?["Inscripcions","Horaris","Info","Balanç econòmic"].includes(name):admin||!["Despeses","Horaris","Info","Balanç econòmic","Google i importacions"].includes(name)).filter(([name])=>cashier||name!=="Pagaments").map(([name])=><option key={name}>{name}</option>)}</select></label><nav
              className="event-tabs"
              aria-label="Pestanyes de la tecnificació"
            >
              {sections
                .filter(
                  ([name]) =>
                    name !== "Tecnificacions" && name !== "Configuració",
                )
                .filter(
                  ([name]) =>
                    (coach ? ["Inscripcions","Horaris","Info","Balanç econòmic"].includes(name) : admin ||
                    ![
                      "Despeses",
                      "Horaris",
                      "Info",
                      "Balanç econòmic",
                      "Google i importacions",
                    ].includes(name)),
                )
                .filter(([name]) => cashier || name !== "Pagaments")
                .map(([name, Icon]) => (
                  <button
                    key={name}
                    className={tab === name ? "active" : ""}
                    onClick={() => {
                      setTab(name);
                      setReception(false);
                    }}
                  >
                    <Icon size={16} />
                    {name}
                  </button>
                ))}
            </nav></>
          )}
          {tab === "Tecnificacions" && (
            <section className="panel event-directory">
              {events.map((event) => (
                <button
                  className="directory-row"
                  key={event.id}
                  onClick={() => enterEvent(event.id)}
                >
                  <span>
                    <strong>{event.name}</strong>
                    <small>
                      {new Date(event.date + "T12:00:00").toLocaleDateString(
                        "ca-ES",
                        { day: "numeric", month: "long", year: "numeric" },
                      )}{" "}
                      · {event.location}
                    </small>
                  </span>
                  <span className={"badge " + event.status}>
                    {event.archived ? "Arxivada" : statusLabel[event.status]}
                  </span>
                </button>
              ))}
              {!events.length && (
                <p>
                  Encara no hi ha cap tecnificació. Crea la primera amb el botó
                  de l’esquerra.
                </p>
              )}
            </section>
          )}
          {selected &&
            (tab === "Pagaments" || tab === "Balanç econòmic") &&
            (cashier || coach) && (
              <>
                <div className="section-title">
                  <h2>Resum econòmic</h2>
                </div>
                <div className={`metric-grid ${canSeeBalance ? "six-metrics" : ""}`} role="region" aria-label="Indicadors econòmics" tabIndex={0}>
                  {metrics.map(([label, value, note], i) => (
                    <article className={`metric metric-tone-${i}`} key={label}>
                      <span className="metric-icon">{[<Wallet size={19}/>,<Check size={19}/>,<RefreshCw size={19}/>,<ChartNoAxesCombined size={19}/>,<Receipt size={19}/>,<Users size={19}/>][i]}</span>
                      <span>{label}</span>
                      <strong>{value}</strong>
                      <small>{note || ""}</small>
                    </article>
                  ))}
                </div>
              </>
            )}
          {admin && tab === "Balanç general" && (
            <section className="panel general-balance-dashboard">
              <div className="dashboard-heading"><h2>Balanç de les tecnificacions</h2>            <div className="dashboard-year-filter">
              <CalendarDays size={20}/><label>
                Filtra per any
                <select value={year} onChange={(e) => setYear(e.target.value)}>
                  <option value="todos">Tots els anys</option>
                  {[...new Set(events.map((e) => e.date.slice(0, 4)))].map(
                    (y) => (
                      <option key={y}>{y}</option>
                    ),
                  )}
                </select>
              </label>
            </div>
              </div>
              <div className="section-title dashboard-counts">
                <span>
                  {
                    visibleEvents.filter((e) =>
                      ["abiertas", "en_curso"].includes(e.status),
                    ).length
                  }{" "}
                  actives ·{" "}
                  {
                    visibleEvents.filter((e) => e.status === "finalizada")
                      .length
                  }{" "}
                  finalitzades · {sum("count")} inscripcions
                </span>
              </div>
              <div className="mini-grid general-metrics">
                {[
                  ["Ingressos cobrats", euro(sum("collected"))],
                  ["Despeses reals", euro(sum("actual"))],
                  ["Resultat econòmic", euro(sum("economic"))],
                ].map(([k, v]) => (
                  <div key={k}>
                    <strong>{v}</strong>
                    <span>{k}</span>
                  </div>
                ))}
              </div>
              <div className="desktop-balance-chart" style={{ height: 220 }}>
                <BalanceChart data={visibleTotals.map(t=>({name:t.event.name,Ingressos:t.collected/100,Despeses:t.actual/100}))}/>
              </div>
              {tab === "Balanç general" && (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Tecnificació</th>
                        <th>Participants</th>
                        <th>Ingressos</th>
                        <th>Despeses reals</th>
                        <th>Resultat</th>
                        <th>Benefici per persona</th>
                        <th>Marge</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleTotals.map((t) => (
                        <tr key={t.event.id}>
                          <td>
                            <button
                              className="text-button"
                              onClick={() =>
                                enterEvent(t.event.id, "Balanç econòmic")
                              }
                            >
                              {t.event.name}
                            </button>
                          </td>
                          <td data-label="Participants">{t.count}</td>
                          <td data-label="Ingressos">{euro(t.collected)}</td>
                          <td data-label="Despeses">{euro(t.actual)}</td>
                          <td data-label="Benefici">{euro(t.economic)}</td>
                          <td data-label="Benefici per tècnic">{(()=>{const share=benefitPerCoach(t.economic,coachCount(t.event.coaches));return share===null?"—":euro(share);})()}</td>
                          <td data-label="Marge">
                            {t.margin === null
                              ? "—"
                              : t.margin.toFixed(1) + "%"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {selected && ["Inscripcions", "Pagaments"].includes(tab) && (
            <section className="panel">

              <div className="table-tools">
                <div className="search">
                  <Search size={18} />
                  <input
                    aria-label="Cerca una participant o un club"
                    placeholder="Cerca una participant o un club…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filtra per estat"
                  value={filter}
                  disabled={!cashier}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="todos">Tots els pagaments</option>
                  {[
                    "pendiente",
                    "pagado",
                    "parcial",
                    "gratuita",
                    "cancelada",
                  ].map((s) => (
                    <option key={s} value={s}>
                      {paymentLabel[s] || s}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Ordena"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="arrival">Ordre d’arribada</option>
                  <option value="level">Nivell (de menor a major)</option>
                  <option value="name">Nom A–Z</option>
                  <option value="pending">Més import pendent</option>
                </select>
                {(query || filter !== "todos" || sort !== "arrival") && <button className="secondary" onClick={() => {setSort("arrival");setFilter("todos");setQuery("");}}>Netejar filtres</button>}
                {admin && (
                  <button className="secondary" onClick={()=>run(()=>downloadExport(eventId))}>Excel</button>
                )}
                {cashier && (
                  <button
                    className="secondary"
                    onClick={() => setReception(!reception)}
                  >
                    {reception ? "Vista completa" : "Mode recepció"}
                  </button>
                )}
              </div>
              <div className="roster-summary">
                <span>{visibleRegs.length} inscripcions</span>
                {cashier && (
                  <>
                    <span>
                      {
                        visibleRegs.filter(
                          (r) =>
                            state(r.due_cents, paid(r.id), r.cancelled) ===
                            "pagado",
                        ).length
                      }{" "}
                      pagades
                    </span>
                    <span>
                      {
                        visibleRegs.filter(
                          (r) =>
                            state(r.due_cents, paid(r.id), r.cancelled) ===
                            "pendiente",
                        ).length
                      }{" "}
                      pendents
                    </span>
                    <span>
                      {
                        visibleRegs.filter(
                          (r) =>
                            state(r.due_cents, paid(r.id), r.cancelled) ===
                            "parcial",
                        ).length
                      }{" "}
                      parcials
                    </span>
                  </>
                )}
                <span>
                  {visibleRegs.filter((r) => !r.cancelled && isAbsent(r.id)).length}{" "}
                  absents
                </span>
              </div>
              {tab === "Inscripcions" && (admin || coach) && !reception && !demo ? (
                <RegistrationRoster eventId={eventId} rows={rows} sort={sort} readOnly={coach} onContextMenu={admin ? openRegistrationMenu : undefined} isAbsent={isAbsent} onAbsent={toggleAbsent} onDetail={(r) => run(() => showDetail(r))} busy={busy} />
              ) : (
              <div className="payment-list"><MobilePager {...mobilePayments}/><div className="table-scroll payment-table">
                <table>
                  <thead>
                    <tr>
                      <th>Participant</th>
                      {showClub && <th>Club</th>}
                      {cashier && (
                        <>
                          <th>Descompte</th>
                          <th>Import</th>
                          <th>Abonat</th>
                          <th>Pendent</th>
                          <th>Estat</th>
                        </>
                      )}
                      <th>Accions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mobilePayments.items.map((r, i) => (
                      <tr key={r.id} onContextMenu={e => openRegistrationMenu(e,r)}>
                        <td>
                          <button
                            className="participant"
                            onClick={() => run(() => showDetail(r))}
                          >
                            <span>
                              <strong>{r.name}</strong>
                              <small>{r.modality || "Sense modalitat"}</small>
                              {isAbsent(r.id) && (
                                <span className="badge absent">Absent</span>
                              )}
                            </span>
                          </button>
                        </td>
                        {showClub && <td>{r.club || "—"}</td>}
                        {cashier && (
                          <>
                            <td data-label="Descompte">{admin ? <button className="discount-cell" disabled={busy || !!closure || r.cancelled} onClick={() => setDiscountReg(r)}>{r.discount_cents ? `−${euro(r.discount_cents)}` : "Afegir descompte"}</button> : euro(r.discount_cents)}</td>
                            <td data-label="Import">{euro(r.due_cents)}</td>
                            <td data-label="Abonat">{euro(paid(r.id))}{paid(r.id)>r.due_cents && <small className="overpayment-badge">{euro(paid(r.id)-r.due_cents)} de més</small>}</td>
                            <td data-label="Pendent">
                              {euro(Math.max(0, r.due_cents - paid(r.id)))}
                            </td>
                            <td data-label="Estat">
                              <span
                                className={
                                  "badge " +
                                  state(r.due_cents, paid(r.id), r.cancelled)
                                }
                              >
                                {
                                  paymentLabel[
                                    state(r.due_cents, paid(r.id), r.cancelled)
                                  ]
                                }
                              </span>
                            </td>
                          </>
                        )}
                        <td>
                          <div className="actions">
                            {cashier && (
                              <button
                                className={
                                  paid(r.id) >= r.due_cents
                                    ? "secondary compact"
                                    : "compact"
                                }
                                disabled={
                                  (r.cancelled && !admin) || busy || !!closure
                                }
                                onClick={() => startPayment(r)}
                              >
                                {paid(r.id) >= r.due_cents
                                  ? "Veure el cobrament"
                                  : "Registrar un pagament"}
                              </button>
                            )}
                            <button
                              type="button"
                              className={
                                isAbsent(r.id)
                                  ? "absence-button marked"
                                  : "secondary compact absence-button"
                              }
                              aria-label={
                                (isAbsent(r.id)
                                  ? "Desfer absència de "
                                  : "Marcar absent a ") + r.name
                              }
                              disabled={busy || r.cancelled}
                              onClick={() => toggleAbsent(r)}
                            >
                              {isAbsent(r.id)
                                ? "Desfer absent"
                                : "Marcar absent"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length && (
                  <p className="empty">
                    No hi ha participants amb aquests filtres. Importa les
                    inscripcions o canvia la cerca.
                  </p>
                )}
              </div><MobilePager {...mobilePayments}/></div>
              )}

            </section>
          )}
          {selected && tab === "Despeses" && admin && (
            <section className="panel">
              <h2>{expenseId ? "Editar la despesa" : "Afegir una despesa"}</h2>
              <div className="form-grid">
                {["concept", "date"].map((k) => (
                  <label key={k}>
                    {
                      (
                        {
                          concept: "Concepte",
                          vendor: "Proveïdor",
                          date: "Data",
                        } as any
                      )[k]
                    }
                    <input
                      type={k === "date" ? "date" : "text"}
                      value={(expenseForm as any)[k]}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Categoria
                  <select
                    value={expenseForm.category}
                    onChange={(e) =>
                      setExpenseForm({
                        ...expenseForm,
                        category: e.target.value,
                      })
                    }
                  >
                    {[
                      "Entrenadors",
                      "Instal·lacions",
                      "Material",
                      "Assegurances",
                      "Desplaçaments",
                      "Dietes",
                      "Publicitat",
                      "Merchandising",
                      "Altres",
                    ].map((s) => (
                      <option key={s} value={s}>
                        {paymentLabel[s] || s}
                      </option>
                    ))}
                  </select>
                </label>
                {["planned"].map((k) => (
                  <label key={k}>
                    {
                      (
                        {
                          planned: "Quantitat (€)",
                          actual: "Real (€)",
                          paid: "Pagat (€)",
                        } as any
                      )[k]
                    }
                    <input
                      inputMode="decimal"
                      value={(expenseForm as any)[k]}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Mètode
                  <select
                    value={expenseForm.method}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, method: e.target.value })
                    }
                  >
                    <option value="cash">Efectiu</option>
                    <option value="transfer">Transferència</option>
                    <option value="card">Targeta</option>
                  </select>
                </label>
              </div>
              <button
                disabled={busy || !!closure}
                onClick={() =>
                  run(async () => {
                    const { planned, actual, paid, ...rest } = expenseForm;
                    const row = {
                      ...rest,
                      event_id: eventId,
                      planned_cents: cents(planned),
                      actual_cents: cents(planned),
                      paid_cents: cents(planned),
                    };
                    if (!row.concept.trim()) throw Error("Indica el concepte");
                    const res = expenseId
                      ? await browserDB()
                          .from("expenses")
                          .update(row)
                          .eq("id", expenseId)
                      : await browserDB().from("expenses").insert(row);
                    if (res.error) throw res.error;
                    setExpenseId(null);
                    setExpenseForm({
                      ...expenseForm,
                      concept: "",
                      planned: "0",
                      actual: "0",
                      paid: "0",
                      date: selected?.date || expenseForm.date,
                    });
                    await refreshEvent();
                  })
                }
              >
                Desa
              </button>
              <div className="table-scroll expense-table">
                <table>
                  <thead>
                    <tr>
                      <th>Concepte</th>
                      <th>Categoria</th>
                      <th>Quantitat</th>
                      <th>Justificant</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((e) => (
                      <tr key={e.id}>
                        <td data-label="Concepte">{e.concept}</td>
                        <td data-label="Categoria">{e.category}</td>
                        <td data-label="Quantitat">{euro(e.planned_cents)}</td>

                        <td>
                          {(e as any).attachment_path && (
                            <button
                              className="text-button"
                              onClick={() =>
                                run(async () => {
                                  const res = await fetch(
                                    "/api/attachments?expense=" + e.id,
                                  );
                                  const data = await res.json();
                                  if (!res.ok) throw Error(data.error);
                                  window.open(
                                    data.url,
                                    "_blank",
                                    "noopener,noreferrer",
                                  );
                                })
                              }
                            >
                              Obrir el justificant
                            </button>
                          )}
                          <input
                            type="file"
                            accept="application/pdf,image/png,image/jpeg"
                            aria-label={
                              "Adjuntar el justificant de " + e.concept
                            }
                            onChange={(ev) => {
                              const f = ev.target.files?.[0];
                              if (f)
                                run(async () => {
                                  const form = new FormData();
                                  form.set("file", f);
                                  form.set("expense", e.id);
                                  await api("/api/attachments", form);
                                  await refreshEvent();
                                  setMessage("Justificant privat desat");
                                });
                            }}
                          />
                        </td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => {
                              setExpenseId(e.id);
                              setExpenseForm({
                                concept: e.concept,
                                category: e.category,
                                planned: String(e.planned_cents / 100),
                                actual: String(e.actual_cents / 100),
                                paid: String(e.paid_cents / 100),
                                method: e.method,
                                date: e.date,
                                vendor: e.vendor,
                              });
                            }}
                          >
                            Editar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {selected && tab === "Balanç econòmic" && coach && <><section className="panel">
            <h2>Detall del balanç</h2>
            <dl className="finance-readonly">{balanceDetails.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            <p className="muted">Accés d’entrenador · Només consulta</p>
          </section><CashChange event={selected} balance={b} count={technicians} readOnly onSaved={async()=>{}}/></>}
          {selected && tab === "Balanç econòmic" && admin && (
            <>
              <div className="two-columns balance-panels">
                <section className="panel">
                  <h2>Cobrat i despeses</h2>
                  <div className="balance-comparison">
                    {[["Cobrat",b.collected,"income"],["Despeses registrades",b.actual,"expense"]].map(([label,value,tone])=><div className="balance-comparison-row" key={String(label)}>
                      <div><span>{label}</span><strong>{euro(Number(value))}</strong></div>
                      <div className="balance-comparison-track" aria-hidden="true"><span className={String(tone)} style={{width:`${Math.max(0,Number(value))/Math.max(b.collected,b.actual,1)*100}%`}}/></div>
                    </div>)}
                  </div>
                </section>
                <section className="panel">
                  <h2>Detall del balanç</h2>
                  <dl className="finance-readonly">{balanceDetails.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                </section>
              </div>
              {expenses.filter(e=>e.actual_cents>0).length>1 && expenseCategories.length>1 && <section className="panel">
                <h2>Despeses per categoria</h2>
                <div style={{height:230}}><BalanceChart expenses data={expenseCategories}/></div>
              </section>}
              <CashChange event={selected} balance={b} count={technicians} onSaved={async()=>{
                const {data,error}=await browserDB().from('events').select('*').eq('id',eventId).single();
                if(error) throw error;
                setEvents(old=>old.map(e=>e.id===eventId?data:e));
                await refreshEvent();
              }}/>

            </>
          )}
          {selected && (tab==="Horaris"||tab==="Info") && (admin||coach) && <EventMaterials key={eventId+tab} eventId={eventId} section={tab} admin={admin} demo={demo}/>}
          {selected?.archived && insideEvent && <div className="notice"><strong>Tecnificació arxivada.</strong> Recupera-la des d’«Editar tecnificació» per importar inscripcions i activar les actualitzacions.</div>}
          {tab === "Google i importacions" && admin && (
            <RegistrationImport key={eventId} eventId={eventId} eventName={selected?.name || "Tecnificació"} savedLink={link} demo={demo} autoSync={autoSync} onAutoSync={setAutoSync} onDone={refreshEvent} onView={() => { setQuery(""); setFilter("todos"); setSort("arrival"); setReception(false); setTab("Inscripcions"); }} />
          )}
          {tab === "Configuració" && admin && (
            <section className="panel">
              <TeamAccess events={events} demo={demo} onChanged={async()=>{const {data,error}=await browserDB().rpc("team_access_history");if(error)throw error;setAudit(data||[]);}} />
              <details className="audit-history"><summary>Últims canvis</summary>
              {!audit.length&&<p>Encara no hi ha canvis d’accés ni entrades registrades.</p>}
              {audit.map((a) => (
                <p key={a.id}>
                  {new Date(a.created_at).toLocaleString("ca-ES")} · {a.description}
                </p>
              ))}
              </details>
            </section>
          )}

        </main>
      </div>
      {editEvent && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Editar la tecnificació"
          >
            <div className="section-title">
              <h2>
                {editEvent === "new"
                  ? "Nova tecnificació"
                  : "Editar la tecnificació"}
              </h2>
              <button
                className="icon"
                aria-label="Tancar"
                onClick={() => setEditEvent(null)}
              >
                ×
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(saveEvent);
              }}
            >
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="form-grid">
                {[
                  "name",
                  "date",
                  "location",
                  "coaches",
                  "poster_url",
                ].map((k) => (
                  <label key={k}>
                    {
                      (
                        {
                          name: "Nom",
                          date: "Data",
                          time: "Horari",
                          season: "Temporada",
                          location: "Pavelló i ubicació",
                          coaches: "Nombre d’entrenadors",
                          price: "Preu base (€)",
                          capacity: "Aforament",
                          poster_url: "Cartell (URL privada)",
                        } as any
                      )[k]
                    }
                    <input
                      required={["name", "date", "price", "capacity", "coaches"].includes(
                        k,
                      )}
                      type={
                        k === "date"
                          ? "date"
                          : k === "capacity" || k === "coaches"
                            ? "number"
                            : "text"
                      }
                      min={k === "coaches" || k === "capacity" ? 1 : undefined}
                      max={k === "coaches" ? 100 : undefined}
                      step={k === "coaches" || k === "capacity" ? 1 : undefined}
                      value={(eventForm as any)[k]}
                      onChange={(e) =>
                        setEventForm({ ...eventForm, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Estat
                  <select
                    value={eventForm.status}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, status: e.target.value })
                    }
                  >
                    {Object.entries(statusLabel).map(([v, l]) => (
                      <option value={v} key={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="full event-schedule">
                  <div className="form-grid">{(["start","end"] as const).map(key => {
                    const timetable=parseSchedule(eventForm.time);
                    return <label key={key}>{key==="start"?"Hora d’inici":"Hora de final"}<select required value={timetable[key]} onChange={e=>setEventForm({...eventForm,time:key==="start"?`${e.target.value} — ${timetable.end}`:`${timetable.start} — ${e.target.value}`})}><option value="">Tria l’hora</option>{timeOptions.map(time=><option key={time}>{time}</option>)}</select></label>;
                  })}</div>
                  <p className="schedule-duration">Durada: <strong>{(()=>{const t=parseSchedule(eventForm.time);const hours=scheduleHours(t.start,t.end);return hours===null?"—":`${hours.toLocaleString("ca-ES")} hores`;})()}</strong></p>
                </div>
                <div className="full"><SimplePricing price={eventForm.price} onPrice={price=>setEventForm({...eventForm,price})} value={eventForm.pricing} onChange={pricing=>setEventForm({...eventForm,pricing})}/></div>
              </div>
              <button disabled={busy}>Desar la tecnificació</button>
              {editEvent !== "new" && (
                <div className="event-management-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const event = events.find((e) => e.id === editEvent);
                        if (event) {
                          await duplicate(event);
                          setEditEvent(null);
                        }
                      })
                    }
                  >
                    Duplicar configuració
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const event = events.find((e) => e.id === editEvent);
                        if (event) await archiveEvent(event);
                      })
                    }
                  >
                    {events.find((e) => e.id === editEvent)?.archived
                      ? "Recuperar tecnificació"
                      : "Arxivar tecnificació"}
                  </button>
                </div>
              )}
            </form>
          </section>
        </div>
      )}
      {payReg && (
        <div className="modal-backdrop">
          <section
            className="modal payment-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Registrar un pagament"
          >
            <div className="section-title">
              <h2>Registrar un pagament</h2>
              <button
                className="icon"
                aria-label="Tancar"
                onClick={() => setPayReg(null)}
              >
                ×
              </button>
            </div>
            <h3>{payReg.name}</h3>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(submitPayment);
              }}
            >
              <label>
                Import a registrar (€)
                <input
                  inputMode="decimal"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  required
                />
              </label>
              <label>
                Mètode
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="cash">Efectiu</option>
                  <option value="card">Targeta</option>
                  <option value="transfer">Transferència</option>
                </select>
              </label>
              {admin && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={refund}
                    onChange={(e) => {
                      setRefund(e.target.checked);
                      setPayReason(
                        e.target.checked
                          ? "Devolució"
                          : "Cobrament de la inscripció",
                      );
                    }}
                  />
                  Registrar una devolució
                </label>
              )}
              {method === "cash" && !refund && (
                <div className="cash-calculator">
                  <label>
                    Efectiu entregat (€)
                    <input
                      inputMode="decimal"
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                    />
                  </label>

                  <p>
                    Canvi a tornar{" "}
                    <strong>
                      {(() => {
                        try {
                          return cash
                            ? euro(Math.max(0, cents(cash) - cents(payAmount)))
                            : "—";
                        } catch {
                          return "—";
                        }
                      })()}
                    </strong>
                  </p>
                </div>
              )}
              <label>
                Motiu
                <input
                  required
                  value={payReason}
                  onChange={(e) => setPayReason(e.target.value)}
                />
              </label>
              <button disabled={busy} className="full">
                {busy ? "Confirmant…" : "Confirmar el moviment"}
              </button>

            </form>
          </section>
        </div>
      )}
      {registrationMenu && <div className="context-menu-backdrop" onClick={()=>setRegistrationMenu(null)} onContextMenu={e=>{e.preventDefault();setRegistrationMenu(null);}}>
        <div role="menu" className="registration-context-menu" style={{left:registrationMenu.x,top:registrationMenu.y}}>
          <button role="menuitem" className="danger" onClick={()=>{setDeleteReg(registrationMenu.r);setRegistrationMenu(null);}}>Eliminar de l’app…</button>
        </div>
      </div>}
      {deleteReg && <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-registration-title">
        <h2 id="delete-registration-title">Eliminar aquesta inscripció?</h2>
        <p><strong>{deleteReg.name}</strong></p>
        <p>S’eliminaran les dades personals de l’app. El full de Google Drive no canviarà i aquesta fila no es tornarà a importar. Aquesta acció és definitiva.</p>
        <p>Si hi ha pagaments registrats, es conservaran els moviments comptables sense el nom de la participant.</p>
        <div className="actions"><button className="secondary" disabled={busy} onClick={()=>setDeleteReg(null)}>Cancel·lar</button><button className="danger" disabled={busy} onClick={()=>run(async()=>{
          const {error}=await browserDB().rpc('delete_registration',{p_id:deleteReg.id});
          if(error) throw error;
          setDeleteReg(null);setDetail(null);await refreshEvent();
        })}>Eliminar definitivament de l’app</button></div>
      </section></div>}
      {discountReg && <ParticipantDiscount registration={discountReg} eventPricing={selected?.pricing} onClose={() => setDiscountReg(null)} onSaved={refreshEvent} />}
      {detail && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Fitxa de la participant"
          >
            <div className="section-title">
              <h2>{detail.name}</h2>
              <button
                className="icon"
                aria-label="Tancar"
                onClick={() => setDetail(null)}
              >
                ×
              </button>
            </div>
            <p>
              {detail.club} · {detail.modality}
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {cashier && (
              <p>
                Original {euro(detail.original_cents)} · Descomptes{" "}
                {euro(detail.discount_cents)} · Final {euro(detail.due_cents)}
              </p>
            )}
            {admin && sensitive && (
              <dl>
                {Object.entries(sensitive).map(([k, v]) => (
                  <div key={k}>
                    <dt>{personalLabel[k] || k}</dt>
                    <dd>{String(v)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {cashier && (
              <>
                <h3>Historial de moviments</h3>
                {payments
                  .filter((p) => p.registration_id === detail.id)
                  .map((p) => (
                    <p key={p.id}>
                      {new Date(p.created_at).toLocaleString("ca-ES")} ·{" "}
                      {euro(p.amount_cents)} ·{" "}
                      {methodLabel[p.method] || p.method} · {p.reason}
                    </p>
                  ))}
              </>
            )}
            <h3>Absència</h3>
            <p>
              {isAbsent(detail.id)
                ? "Absent: no s’ha presentat."
                : "No hi ha cap absència registrada."}
            </p>
            {admin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run(async () => {
                    const { error } = await browserDB().rpc(
                      "edit_registration",
                      {
                        p_id: detail.id,
                        p_due: cents(String(f.get("due"))),
                        p_reason: String(f.get("reason")),
                        p_note: String(f.get("note")),
                        p_cancelled: f.get("cancelled") === "on",
                      },
                    );
                    if (error) throw error;
                    await refreshEvent();
                    setDetail(null);
                  });
                }}
              >
                <label>
                  Import personalitzat (€)
                  <input
                    name="due"
                    defaultValue={detail.due_cents / 100}
                    required
                  />
                </label>
                <label>
                  Motiu obligatori
                  <input name="reason" required />
                </label>
                <label>
                  Nota interna
                  <input name="note" defaultValue={detail.internal_note} />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    name="cancelled"
                    defaultChecked={detail.cancelled}
                  />
                  Inscripció cancel·lada
                </label>
                <button disabled={busy}>Desar l’ajust</button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
