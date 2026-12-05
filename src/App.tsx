import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowDown, ArrowUp, Home, ChartNoAxesColumn, Settings, Pencil, Trash2, Camera as CameraIcon, Image as ImageIcon, FileText, UserRound, LogOut, ShieldCheck, Download, Upload, DatabaseBackup } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';

type Kind = 'RECEITA' | 'DESPESA';
type Status = 'Pago' | 'Pendente';
type Payment = 'PIX' | 'Cartão de crédito' | 'Cartão de débito' | 'Dinheiro' | 'Transferência' | 'Depósito';
type Entry = { id:string; kind:Kind; description:string; category:string; amount:number; date:string; status:Status; paidBy:string; paymentMethod:Payment; installments?:number; dueDate?:string; sender?:string; account?:string; receiptName?:string; receiptData?:string; createdBy?:string };
type CardConfig = { limit:number; statement:number; reserved:number; dueDay:number };
type Role = 'admin' | 'compras';
const STORAGE='nossa-casa-lancamentos-v1', CARD='nossa-casa-cartao-v1', BUDGET='nossa-casa-orcamento-v1', PIX_EXPECTED='nossa-casa-pix-previsto-v1';
const ADMIN_EMAILS=['lucilbilll@gmail.com','dikadetudoporsuzyoliveira@gmail.com'];
const PURCHASE_EMAILS=['santanaelen79@gmail.com','michelfranca2009@gmail.com'];
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const read=<T,>(key:string,fallback:T):T=>{try{const x=localStorage.getItem(key);return x?JSON.parse(x) as T:fallback}catch{return fallback}};
const defaultCard:CardConfig={limit:5000,statement:0,reserved:0,dueDay:15};
const entriesRef=collection(db,'lancamentos');
const cardRef=doc(db,'configuracoes','cartao');
const budgetRef=doc(db,'configuracoes','orcamentoConstrucao');
const roleFor=(email:string):Role|null=>ADMIN_EMAILS.includes(email.toLowerCase())?'admin':PURCHASE_EMAILS.includes(email.toLowerCase())?'compras':null;
const cloudEntry=(entry:Entry,createdBy:string)=>{const {receiptData: _receiptData,...data}=entry;return {...data,createdBy};};

export default function App(){
 const [user,setUser]=useState<User|null>(null);
 const [photoFailed,setPhotoFailed]=useState(false);
 const [authLoading,setAuthLoading]=useState(true);
 const [authBusy,setAuthBusy]=useState(false);
 const [authError,setAuthError]=useState('');
 const [syncError,setSyncError]=useState('');
 const [syncReady,setSyncReady]=useState(false);
 const [entries,setEntries]=useState<Entry[]>(()=>read(STORAGE,[]));
 const [card,setCard]=useState<CardConfig>(()=>read(CARD,defaultCard));
 const [budget,setBudget]=useState<number>(()=>read(BUDGET,0));
 const [budgetForm,setBudgetForm]=useState<string>(()=>String(read<number>(BUDGET,0)));
 const [savingBudget,setSavingBudget]=useState(false);
 const [pixExpected,setPixExpected]=useState<number>(()=>read(PIX_EXPECTED,0));
 const [pixExpectedForm,setPixExpectedForm]=useState<string>(()=>String(read<number>(PIX_EXPECTED,0)));
 const [savingPixExpected,setSavingPixExpected]=useState(false);
 const [tab,setTab]=useState<'construction'|'reports'|'settings'>('construction');
 const [bottomNavVisible,setBottomNavVisible]=useState(true);
 const [backupBusy,setBackupBusy]=useState(false);
 const [savingEntry,setSavingEntry]=useState(false);
 const submitInProgress=useRef(false);
 const pendingEntryId=useRef<string|null>(null);
 const lastSubmission=useRef<{fingerprint:string;at:number}|null>(null);
 const [restoreFile,setRestoreFile]=useState<File|null>(null);
 const [lastBackup,setLastBackup]=useState<string>(()=>localStorage.getItem('nossa-casa-last-backup')||'');
 const [kind,setKind]=useState<Kind>('DESPESA'),[description,setDescription]=useState(''),[category,setCategory]=useState('Material de construção'),[amount,setAmount]=useState(''),[date,setDate]=useState(today()),[status,setStatus]=useState<Status>('Pago'),[paidBy,setPaidBy]=useState('Luciano'),[payment,setPayment]=useState<Payment>('PIX'),[installments,setInstallments]=useState('1'),[dueDate,setDueDate]=useState(''),[sender,setSender]=useState(''),[account,setAccount]=useState(''),[receipt,setReceipt]=useState<{name:string;data:string}|null>(null),[filter,setFilter]=useState<'TODOS'|Kind>('TODOS'),[error,setError]=useState(''),[editing,setEditing]=useState<string|null>(null);
 const fileRef=useRef<HTMLInputElement>(null);
 const backupFileRef=useRef<HTMLInputElement>(null);
 const email=user?.email?.toLowerCase()||'';
 const role=roleFor(email);
 const isAdmin=role==='admin';

 useEffect(()=>onAuthStateChanged(auth,(current)=>{setUser(current);setPhotoFailed(false);setAuthLoading(false);setAuthError('')}),[]);
 useEffect(()=>{localStorage.setItem(STORAGE,JSON.stringify(entries))},[entries]);
 useEffect(()=>{localStorage.setItem(CARD,JSON.stringify(card))},[card]);
 useEffect(()=>{localStorage.setItem(BUDGET,JSON.stringify(budget))},[budget]);
 useEffect(()=>{localStorage.setItem(PIX_EXPECTED,JSON.stringify(pixExpected))},[pixExpected]);

 const lastScrollY=useRef(0);
 useEffect(()=>{
  if(!Capacitor.isNativePlatform())return;
  const handleScroll=()=>{
   const currentY=Math.max(0,window.scrollY);
   const delta=currentY-lastScrollY.current;
   if(currentY<32)setBottomNavVisible(true);
   else if(delta>5)setBottomNavVisible(false);
   else if(delta<-5)setBottomNavVisible(true);
   lastScrollY.current=currentY;
  };
  lastScrollY.current=window.scrollY;
  window.addEventListener('scroll',handleScroll,{passive:true});
  return ()=>window.removeEventListener('scroll',handleScroll);
 },[]);

 useEffect(()=>{
  if(!user||!role)return;
  setSyncReady(false);setSyncError('');
  let active=true;
  const prepareCloud=async()=>{
   try{
    if(isAdmin){
     const cloudSnapshot=await getDocs(entriesRef);
     if(cloudSnapshot.empty){
      const localEntries=read<Entry[]>(STORAGE,[]);
      for(let start=0;start<localEntries.length;start+=450){
       const batch=writeBatch(db);
       localEntries.slice(start,start+450).forEach(entry=>batch.set(doc(entriesRef,entry.id),cloudEntry(entry,email)));
       await batch.commit();
      }
     }
     await runTransaction(db,async transaction=>{
      const current=await transaction.get(cardRef);
      const currentBudget=await transaction.get(budgetRef);
      if(!current.exists())transaction.set(cardRef,card);
      if(!currentBudget.exists())transaction.set(budgetRef,{total:budget});
     });
    }
    if(!active)return;
    const unsubscribeEntries=onSnapshot(entriesRef,snapshot=>{
     const local=read<Entry[]>(STORAGE,[]);
     const localById=new Map(local.map(entry=>[entry.id,entry]));
     const remote=snapshot.docs.map(item=>{
      const data=item.data() as Entry;
      const cached=localById.get(item.id);
      return {...data,id:item.id,receiptData:cached?.receiptData,receiptName:data.receiptName||cached?.receiptName} as Entry;
     }).sort((a,b)=>b.date.localeCompare(a.date));
     setEntries(remote);setSyncReady(true);
    },reason=>{setSyncError(`Não foi possível sincronizar os lançamentos: ${reason.message}`);setSyncReady(true)});
    const unsubscribeCard=onSnapshot(cardRef,snapshot=>{
     if(snapshot.exists())setCard({...defaultCard,...snapshot.data()} as CardConfig);
    },reason=>setSyncError(`Não foi possível sincronizar as configurações antigas: ${reason.message}`));
    const unsubscribeBudget=onSnapshot(budgetRef,snapshot=>{
     if(snapshot.exists()){
      const data=snapshot.data();const value=data.total;const expected=data.pixExpected;
      if(typeof value==='number'&&Number.isFinite(value)&&value>=0){setBudget(value);setBudgetForm(String(value));}
      if(typeof expected==='number'&&Number.isFinite(expected)&&expected>=0){setPixExpected(expected);setPixExpectedForm(String(expected));}
     }
    },reason=>setSyncError(`Não foi possível sincronizar o orçamento: ${reason.message}`));
    return ()=>{unsubscribeEntries();unsubscribeCard();unsubscribeBudget()};
   }catch(reason){
    if(active){setSyncError(reason instanceof Error?reason.message:'Falha ao conectar ao Firestore.');setSyncReady(true)}
   }
  };
  let cleanup:(()=>void)|undefined;
  void prepareCloud().then(unsubscribe=>{if(!active)unsubscribe?.();else cleanup=unsubscribe});
  return ()=>{active=false;cleanup?.()};
 },[user,role,isAdmin,email]);

 const totals=useMemo(()=>({income:entries.filter(e=>e.kind==='RECEITA'&&e.status==='Pago').reduce((s,e)=>s+e.amount,0),paid:entries.filter(e=>e.kind==='DESPESA'&&e.status==='Pago').reduce((s,e)=>s+e.amount,0),pending:entries.filter(e=>e.kind==='DESPESA'&&e.status==='Pendente').reduce((s,e)=>s+e.amount,0),materials:entries.filter(e=>e.kind==='DESPESA'&&e.status==='Pago'&&e.category==='Material de construção').reduce((s,e)=>s+e.amount,0)}),[entries]);
 const pixReceived=entries.filter(e=>e.kind==='RECEITA'&&e.status==='Pago'&&e.paymentMethod==='PIX').reduce((sum,e)=>sum+e.amount,0);
  const pixProgress=pixExpected>0?Math.min(100,pixReceived/pixExpected*100):0;
  const pixRemaining=Math.max(pixExpected-pixReceived,0);
  const progress=budget>0?Math.min(100,totals.paid/budget*100):0;
 const remainingBudget=Math.max(budget-totals.paid,0);
 async function login(){
  setAuthBusy(true);setAuthError('');
  try{
   if(Capacitor.isNativePlatform()){
    const result=await FirebaseAuthentication.signInWithGoogle({skipNativeAuth:true});
    const idToken=result.credential?.idToken;
    if(!idToken)throw new Error('O Google não retornou o token de acesso. Confira a configuração OAuth do Firebase.');
    await signInWithCredential(auth,GoogleAuthProvider.credential(idToken));
   }else{
    await signInWithPopup(auth,new GoogleAuthProvider());
   }
  }catch(reason){setAuthError(reason instanceof Error?reason.message:'Não foi possível entrar com Google.')}finally{setAuthBusy(false)}
 }
 async function logout(){
  if(!confirm('Deseja sair da sua conta?'))return;
  try{if(Capacitor.isNativePlatform())await FirebaseAuthentication.signOut();await signOut(auth);setEntries(read(STORAGE,[]));setCard(read(CARD,defaultCard));setBudget(read(BUDGET,0));setBudgetForm(String(read<number>(BUDGET,0)));setPixExpected(read(PIX_EXPECTED,0));setPixExpectedForm(String(read<number>(PIX_EXPECTED,0)));setSyncReady(false)}catch(reason){setAuthError(reason instanceof Error?reason.message:'Não foi possível sair da conta.')}}
 function resetForm(){pendingEntryId.current=null;setEditing(null);setKind('DESPESA');setDescription('');setCategory('Material de construção');setAmount('');setDate(today());setStatus('Pago');setPaidBy('Luciano');setPayment('PIX');setInstallments('1');setDueDate('');setSender('');setAccount('');setReceipt(null);setError('')}
 function handleFile(file?:File){if(!file)return;if(file.size>2*1024*1024){setError('O comprovante deve ter no máximo 2 MB.');return}const reader=new FileReader();reader.onload=()=>setReceipt({name:file.name,data:String(reader.result)});reader.readAsDataURL(file)}
 async function takePhoto(){setError('A captura pela câmera será configurada na próxima etapa. Por enquanto, use Enviar arquivo para anexar uma foto ou PDF.')}
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!user||!role||submitInProgress.current)return;
  submitInProgress.current=true;
  setSavingEntry(true);
  const value=Number(amount.replace(/\\./g,'').replace(',','.'));
  if(!description.trim()||!Number.isFinite(value)||value<=0){
   setError('Informe descrição e valor válido.');
   submitInProgress.current=false;setSavingEntry(false);return;
  }
  if(!isAdmin&&kind!=='DESPESA'){
   setError('Seu acesso permite cadastrar somente compras.');
   submitInProgress.current=false;setSavingEntry(false);return;
  }
  if(kind==='DESPESA'&&payment==='Cartão de crédito'&&(!Number.isInteger(+installments)||+installments<1||+installments>48)){
   setError('Informe de 1 a 48 parcelas.');
   submitInProgress.current=false;setSavingEntry(false);return;
  }

  const fingerprint=JSON.stringify([
   email,editing||'',kind,description.trim(),category,value,date,status,
   paidBy,payment,kind==='DESPESA'&&payment==='Cartão de crédito'?installments:'',
   dueDate,sender.trim(),account.trim(),receipt?.name||''
  ]);
  const now=Date.now();
  if(!editing&&lastSubmission.current&&lastSubmission.current.fingerprint===fingerprint&&now-lastSubmission.current.at<8000){
   setError('Este lançamento já foi enviado. Aguarde a sincronização antes de cadastrar novamente.');
   submitInProgress.current=false;setSavingEntry(false);return;
  }
  if(!editing)lastSubmission.current={fingerprint,at:now};

  const entryId=editing||(pendingEntryId.current??=(crypto.randomUUID()));
  const entry:Entry={
   id:entryId,kind,description:description.trim(),
   category:kind==='RECEITA'?'Receita':category,
   amount:value,date,status,paidBy,paymentMethod:payment,
   ...(kind==='DESPESA'&&payment==='Cartão de crédito'?{installments:+installments,dueDate:dueDate||undefined}:{}),
   ...(kind==='RECEITA'?{sender:sender.trim()||undefined}:{}),
   ...(account.trim()?{account:account.trim()}:{}),
   ...(receipt?{receiptName:receipt.name,receiptData:receipt.data}:{}),
   createdBy:editing?entries.find(item=>item.id===editing)?.createdBy||email:email
  };
  try{
   const entryRef=doc(entriesRef,entry.id);
   await runTransaction(db,async transaction=>{
    const existing=await transaction.get(entryRef);
    if(!existing.exists())transaction.set(entryRef,cloudEntry(entry,entry.createdBy||email));
    else if(editing)transaction.set(entryRef,cloudEntry(entry,entry.createdBy||email),{merge:true});
   });
   setEntries(old=>editing
    ?old.map(item=>item.id===editing?entry:item)
    :[entry,...old.filter(item=>item.id!==entry.id)]);
   pendingEntryId.current=null;
   resetForm();
   setTab('construction');
  }catch(reason){
   setError(reason instanceof Error?`Falha ao salvar na nuvem: ${reason.message}`:'Falha ao salvar na nuvem.');
  }finally{
   submitInProgress.current=false;
   setSavingEntry(false);
  }
 }
 function edit(e:Entry){if(!isAdmin)return;setEditing(e.id);setKind(e.kind);setDescription(e.description);setCategory(e.category);setAmount(e.amount.toFixed(2).replace('.',','));setDate(e.date);setStatus(e.status);setPaidBy(e.paidBy);setPayment(e.paymentMethod||'PIX');setInstallments(String(e.installments||1));setDueDate(e.dueDate||'');setSender(e.sender||'');setAccount(e.account||'');setReceipt(e.receiptData&&e.receiptName?{name:e.receiptName,data:e.receiptData}:null);setTab('construction');window.scrollTo({top:0,behavior:'smooth'})}
 async function remove(id:string){
  if(!isAdmin)return;
  const target=entries.find(item=>item.id===id);
  if(!target){setSyncError('Este lançamento não foi encontrado na lista atual. Atualize a tela e tente novamente.');return}
  const label=`${target.description} — ${money(target.amount)} (${target.date})`;
  if(!confirm(`Excluir somente este lançamento?\n\n${label}\n\nOs demais registros serão mantidos.`))return;
  try{
   const exactEntryRef=doc(db,'lancamentos',id);
   await deleteDoc(exactEntryRef);
   setEntries(old=>old.filter(item=>item.id!==id));
  }catch(reason){setSyncError(reason instanceof Error?`Falha ao excluir o lançamento selecionado: ${reason.message}`:'Falha ao excluir o lançamento selecionado.')}
 }

 function downloadBackupFile(payload:unknown){
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=`nossa-casa-backup-${today()}.json`;
  document.body.appendChild(anchor);anchor.click();anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function createBackup(){
  if(!isAdmin)return;
  setBackupBusy(true);
  try{
   const payload={format:'nossa-casa-backup',version:3,exportedAt:new Date().toISOString(),data:{entries,card,budget,pixExpected}};
   downloadBackupFile(payload);
   const stamp=new Date().toISOString();
   localStorage.setItem('nossa-casa-last-backup',stamp);setLastBackup(stamp);
   setSyncError('');
  }catch(reason){setSyncError(reason instanceof Error?`Não foi possível criar o backup: ${reason.message}`:'Não foi possível criar o backup.')}
  finally{setBackupBusy(false)}
 }
 async function restoreBackup(){
  if(!isAdmin||!restoreFile)return;
  setBackupBusy(true);
  try{
   if(restoreFile.size>20*1024*1024)throw new Error('O arquivo ultrapassa o limite de 20 MB.');
   const raw=JSON.parse(await restoreFile.text()) as {format?:unknown;version?:unknown;data?:{entries?:unknown;card?:unknown;budget?:unknown;pixExpected?:unknown}};
   if(raw.format!=='nossa-casa-backup'||(raw.version!==1&&raw.version!==2&&raw.version!==3)||!raw.data||!Array.isArray(raw.data.entries)||!raw.data.card||typeof raw.data.card!=='object')throw new Error('Arquivo inválido ou incompatível com o backup do Nossa Casa.');
   const restoredEntries=raw.data.entries as Entry[];
   const restoredCard=raw.data.card as CardConfig;
   const restoredBudget=(raw.version===2||raw.version===3)?raw.data.budget:0;
    const restoredPixExpected=raw.version===3?raw.data.pixExpected:0;
   const validEntries=restoredEntries.every(entry=>entry&&typeof entry.id==='string'&&entry.id.length>0&&(entry.kind==='DESPESA'||entry.kind==='RECEITA')&&typeof entry.description==='string'&&typeof entry.amount==='number'&&Number.isFinite(entry.amount)&&typeof entry.date==='string');
   const validCard=['limit','statement','reserved','dueDay'].every(key=>typeof (restoredCard as unknown as Record<string,unknown>)[key]==='number'&&Number.isFinite((restoredCard as unknown as Record<string,number>)[key]));
   if(!validEntries||!validCard||(typeof restoredBudget!=='number'||!Number.isFinite(restoredBudget)||restoredBudget<0)||(typeof restoredPixExpected!=='number'||!Number.isFinite(restoredPixExpected)||restoredPixExpected<0))throw new Error('O backup contém lançamentos ou configurações inválidas. Nenhum dado foi alterado.');
   const uniqueIds=new Set(restoredEntries.map(entry=>entry.id));
   if(uniqueIds.size!==restoredEntries.length)throw new Error('O backup contém IDs repetidos. Nenhum dado foi alterado.');
   if(!confirm(`Restaurar ${restoredEntries.length} lançamentos e o orçamento da construção?\n\nAntes da restauração, será baixado um backup dos dados atuais. Os dados atuais na nuvem serão substituídos.`))return;
   // Sempre salva uma cópia do estado atual antes de substituir a nuvem.
   downloadBackupFile({format:'nossa-casa-backup',version:3,exportedAt:new Date().toISOString(),data:{entries,card,budget,pixExpected}});
   const backupStamp=new Date().toISOString();
   localStorage.setItem('nossa-casa-last-backup',backupStamp);setLastBackup(backupStamp);
   const current=await getDocs(entriesRef);
   const operationCount=current.size+restoredEntries.length+2;
   if(operationCount>500)throw new Error(`A restauração exigiria ${operationCount} operações. O limite seguro de uma restauração é 500 operações; nenhum dado da nuvem foi alterado.`);
   const batch=writeBatch(db);
   current.docs.forEach(item=>batch.delete(item.ref));
   restoredEntries.forEach(entry=>batch.set(doc(db,'lancamentos',entry.id),cloudEntry(entry,entry.createdBy||email)));
   batch.set(cardRef,restoredCard);
   batch.set(budgetRef,{total:restoredBudget,pixExpected:restoredPixExpected});
   await batch.commit();
   localStorage.setItem(STORAGE,JSON.stringify(restoredEntries));
   localStorage.setItem(CARD,JSON.stringify(restoredCard));
   localStorage.setItem(BUDGET,JSON.stringify(restoredBudget));
    localStorage.setItem(PIX_EXPECTED,JSON.stringify(restoredPixExpected));
   setEntries(restoredEntries);setCard(restoredCard);setBudget(restoredBudget);setBudgetForm(String(restoredBudget));setPixExpected(restoredPixExpected);setPixExpectedForm(String(restoredPixExpected));setRestoreFile(null);
   if(backupFileRef.current)backupFileRef.current.value='';
   setSyncError('');
   alert('Backup restaurado com sucesso. Os dados da família foram atualizados.');
  }catch(reason){setSyncError(reason instanceof Error?`Restauração não concluída: ${reason.message}`:'Restauração não concluída. Os dados precisam ser conferidos.');}
  finally{setBackupBusy(false)}
 }

 async function saveBudget(e:React.FormEvent){
  e.preventDefault();if(!isAdmin)return;
  const value=Number(budgetForm.replace(',','.'));
  if(!Number.isFinite(value)||value<=0){setSyncError('Informe um orçamento válido, maior que zero.');return}
  setSavingBudget(true);
  try{
   await setDoc(budgetRef,{total:value},{merge:true});
   setBudget(value);setTab('construction');setSyncError('');
  }catch(reason){
   setSyncError(reason instanceof Error?`Não foi possível salvar o orçamento. Verifique as regras publicadas no Firebase: ${reason.message}`:'Não foi possível salvar o orçamento da construção.');
  }finally{setSavingBudget(false)}
 }
 async function savePixExpected(e:React.FormEvent){
  e.preventDefault();if(!isAdmin)return;
  const value=Number(pixExpectedForm.replace(',','.'));
  if(!Number.isFinite(value)||value<0){setSyncError('Informe uma previsão de PIX válida, igual ou maior que zero.');return}
  setSavingPixExpected(true);
  try{
   await setDoc(budgetRef,{pixExpected:value},{merge:true});
   setPixExpected(value);setTab('construction');setSyncError('');
  }catch(reason){
   setSyncError(reason instanceof Error?`Não foi possível salvar a previsão de PIX. Verifique as regras publicadas no Firebase: ${reason.message}`:'Não foi possível salvar a previsão de PIX.');
  }finally{setSavingPixExpected(false)}
 }
 function downloadPdf(){const rows=entries.map(e=>`<tr><td>${e.date}</td><td>${e.kind==='RECEITA'?'Receita':'Despesa'}</td><td>${e.description}</td><td>${e.paymentMethod}</td><td>${e.account||'Não informado'}</td><td>${e.status}</td><td>${money(e.amount)}</td></tr>`).join('');const w=window.open('','_blank');if(!w){alert('Permita a abertura de janelas para gerar o PDF.');return}w.document.write(`<html><head><title>Relatório Nossa Casa</title><style>body{font:12px Arial;padding:28px;color:#17243b}h1{color:#17243b}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;text-align:left}th{background:#fff4c9}</style></head><body><h1>Nossa Casa — Relatório da construção</h1><p>Receitas recebidas: ${money(totals.income)} | Despesas pagas: ${money(totals.paid)} | Pendentes: ${money(totals.pending)} | Saldo: ${money(totals.income-totals.paid)}</p><table><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Pagamento</th><th>Conta / carteira</th><th>Situação</th><th>Valor</th></tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close()}
 const visible=entries.filter(e=>filter==='TODOS'||e.kind===filter).sort((a,b)=>b.date.localeCompare(a.date));
 const progressBox=<section className="construction-progress"><div className="progress-heading"><div><h2>Progresso financeiro da construção</h2><p>Acompanhe quanto já foi pago e quanto está previsto para a obra.</p></div></div><div className="progress-value">{money(totals.paid)}</div><div className="progress-caption">Valor pago na construção</div><div className="progress-track"><span style={{width:`${progress}%`}}/></div><div className="progress-label"><span>Pago</span><span>Previsto</span></div><div className="progress-amounts"><strong>{money(totals.paid)}</strong><strong>{money(budget)}</strong></div><div className="progress-footer"><span>Falta pagar</span><strong>{budget>0?money(remainingBudget):'Defina o orçamento em Configurações'}</strong></div></section>;
  const pixProgressBox=<section className="construction-progress pix-progress"><div className="progress-heading"><div><h2>Previsão de recebimentos PIX</h2><p>Acompanhe quanto espera receber e quanto já entrou.</p></div></div><div className="progress-value">{money(pixReceived)}</div><div className="progress-caption">Valor recebido via PIX</div><div className="progress-track"><span style={{width:`${pixProgress}%`}}/></div><div className="progress-label"><span>Recebido</span><span>Previsto</span></div><div className="progress-amounts"><strong>{money(pixReceived)}</strong><strong>{money(pixExpected)}</strong></div><div className="progress-footer"><span>Falta receber</span><strong>{pixExpected>0?money(pixRemaining):'Defina a previsão em Configurações'}</strong></div></section>;

 if(authLoading)return <div className="auth-screen"><div className="auth-card"><div className="brand-mark"><Home size={25}/></div><h1>Nossa Casa</h1><p>Verificando seu acesso...</p></div></div>;
 if(!user)return <div className="auth-screen"><div className="auth-card"><div className="brand-mark"><Home size={25}/></div><h1>Nossa Casa</h1><p>Entre com sua conta Google autorizada para acessar os dados compartilhados da construção.</p><button className="button primary google-login" onClick={login} disabled={authBusy}>{authBusy?'Conectando...':'Entrar com Google'}</button>{authError&&<p className="error">{authError}</p>}<small>Somente as quatro contas familiares autorizadas podem acessar este aplicativo.</small></div></div>;
 if(!role)return <div className="auth-screen"><div className="auth-card"><ShieldCheck size={32}/><h1>Acesso não autorizado</h1><p>A conta <strong>{email}</strong> não está cadastrada para usar o Nossa Casa.</p><button className="button outline" onClick={logout}>Sair e trocar de conta</button></div></div>;

 return <div className={Capacitor.isNativePlatform()?'app-shell native-app':'app-shell'}>
 <header className="topbar"><div className="brand"><div className="brand-mark"><Home size={23}/></div><div><h1>Nossa Casa</h1><p>Controle da construção</p></div></div><div className="header-right"><div className="desktop-nav"><Nav tab={tab} setTab={setTab} isAdmin={isAdmin}/></div><button className="profile-button" type="button" title="Sair da conta" onClick={logout}>{user.photoURL&&!photoFailed?<img className="profile-photo" src={user.photoURL} alt="Foto do perfil" referrerPolicy="no-referrer" onError={()=>setPhotoFailed(true)}/>:<span className="profile-avatar"><UserRound size={21}/></span>}<span className="profile-label">{user.displayName||email} · {isAdmin?'Administrador':'Compras'}</span><LogOut size={15}/></button></div></header>
 <main className="main-content">
 {!syncReady&&<p className="sync-notice">Conectando e sincronizando os dados da família...</p>}{syncError&&<p className="error sync-error">{syncError}</p>}
 {tab==='construction'&&<>
 <section className="summary-grid"><Summary title="Receitas recebidas" value={totals.income} icon={<ArrowUp/>} tone="green"/><Summary title="Despesas pagas" value={totals.paid} icon={<ArrowDown/>} tone="red"/><Summary title="Despesas pendentes" value={totals.pending} icon={<ArrowDown/>} tone="red"/><Summary title="Saldo da construção" value={totals.income-totals.paid}/></section>
 <section className="top-grid"><div className="simple-card"><small>Materiais pagos</small><strong>{money(totals.materials)}</strong></div>{progressBox}{pixProgressBox}</section>
 <section className="content-grid"><form className="panel form-panel" onSubmit={submit}>{editing?<div className="page-heading"><button type="button" className="back-button" aria-label="Cancelar edição e voltar" onClick={resetForm}><ArrowLeft size={21}/></button><h2>Editar registro</h2></div>:<h2>Registrar compra ou receita</h2>}<div className="toggle"><button type="button" className={kind==='DESPESA'?'selected':''} onClick={()=>setKind('DESPESA')}>Compra (↓)</button>{isAdmin&&<button type="button" className={kind==='RECEITA'?'selected':''} onClick={()=>setKind('RECEITA')}>Receita (↑)</button>}</div>
 <label>Descrição<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: 10 sacos de cimento" required/></label>
 {kind==='DESPESA'&&<label>Categoria<select value={category} onChange={e=>setCategory(e.target.value)}><option>Material de construção</option><option>Alimentação</option><option>Ferramentas</option><option>Transporte</option><option>Outras despesas</option></select></label>}
 {kind==='RECEITA'&&<label>Origem / quem enviou<input value={sender} onChange={e=>setSender(e.target.value)} placeholder="Nome ou origem do dinheiro"/></label>}
 <label>Conta / carteira utilizada<input value={account} onChange={e=>setAccount(e.target.value)} placeholder="Ex.: Nubank, Banco do Brasil, Caixa ou Dinheiro em mãos"/></label>
 <label>Forma de {kind==='RECEITA'?'recebimento':'pagamento'}<select value={payment} onChange={e=>setPayment(e.target.value as Payment)}>{(kind==='RECEITA'?['PIX','Transferência','Depósito','Dinheiro']:['PIX','Dinheiro','Transferência']).map(x=><option key={x}>{x}</option>)}{editing&&payment==='Cartão de crédito'&&<option value="Cartão de crédito">Cartão de crédito (registro antigo)</option>}{editing&&payment==='Cartão de débito'&&<option value="Cartão de débito">Cartão de débito (registro antigo)</option>}</select></label>
 <div className="two-fields"><label>Valor (R$)<input value={amount} onChange={e=>setAmount(e.target.value)} inputMode="decimal" placeholder="0,00" required/></label><label>Data<input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label></div>
 <div className="two-fields"><label>Situação<select value={status} onChange={e=>setStatus(e.target.value as Status)}><option>Pago</option><option>Pendente</option></select></label><label>{kind==='RECEITA'?'Quem recebeu':'Quem pagou'}<select value={paidBy} onChange={e=>setPaidBy(e.target.value)}><option>Luciano</option><option>Suzana</option><option>Eilen</option><option>Michel</option></select></label></div>
 <div className="receipt-area"><span>Comprovante (armazenado neste aparelho)</span><div className="receipt-actions"><button type="button" className="button outline" onClick={takePhoto}><CameraIcon size={17}/> Tirar foto</button><button type="button" className="button outline" onClick={()=>fileRef.current?.click()}><ImageIcon size={17}/> Enviar arquivo</button><button type="button" className="button outline" onClick={downloadPdf}><FileText size={17}/> Relatório PDF</button></div><input ref={fileRef} hidden type="file" accept="image/*,application/pdf" onChange={e=>handleFile(e.target.files?.[0])}/>{receipt&&<p className="attached">{receipt.name} <button type="button" onClick={()=>setReceipt(null)}>Remover</button></p>}</div>
 {error&&<p className="error">{error}</p>}<div className="form-actions"><button className="button primary" type="submit" disabled={!syncReady||savingEntry}>{savingEntry?'Salvando...':editing?'Salvar alterações':'Salvar registro'}</button>{editing&&<button className="button outline" type="button" onClick={resetForm}>Cancelar</button>}</div></form>
 <section className="panel history-panel"><div className="history-head"><h2>Histórico da construção</h2><select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="TODOS">Todos</option><option value="DESPESA">Despesas</option>{isAdmin&&<option value="RECEITA">Receitas</option>}</select></div>{visible.length===0?<div className="empty">Nenhum lançamento registrado</div>:visible.map(e=><article className="history-item" key={e.id}><div className="history-info"><strong>{e.description}</strong><small>{e.kind==='RECEITA'?'Receita':e.category} · {e.date} · {e.paidBy} · {e.paymentMethod}{e.sender?` · Origem: ${e.sender}`:''}{e.account?` · Conta: ${e.account}`:''}</small><span className={e.status==='Pago'?'status-paid':'status-pending'}>{e.status}</span>{e.receiptData?<a href={e.receiptData} download={e.receiptName||'comprovante'}>Ver comprovante (neste aparelho)</a>:e.receiptName&&<small>Comprovante: {e.receiptName} (anexo local)</small>}</div><b className={e.kind==='RECEITA'?'income':'expense'}>{e.kind==='RECEITA'?'+':'−'} {money(e.amount)}</b>{isAdmin&&<div className="item-actions"><button aria-label="Editar" onClick={()=>edit(e)}><Pencil size={17}/></button><button aria-label="Excluir" onClick={()=>remove(e.id)}><Trash2 size={17}/></button></div>}</article>)}</section></section>
 </>}
 {tab==='reports'&&<section className="panel reports"><div className="page-heading"><button type="button" className="back-button" aria-label="Voltar para construção" onClick={()=>setTab('construction')}><ArrowLeft size={21}/></button><h2>Relatórios da construção</h2></div><div className="summary-grid"><Summary title="Receitas recebidas" value={totals.income} icon={<ArrowUp/>} tone="green"/><Summary title="Despesas pagas" value={totals.paid} icon={<ArrowDown/>} tone="red"/><Summary title="Despesas pendentes" value={totals.pending} icon={<ArrowDown/>} tone="red"/><Summary title="Saldo" value={totals.income-totals.paid}/></div><button className="button primary" onClick={downloadPdf}>Gerar / baixar relatório em PDF</button><p className="hint">O PDF será aberto na janela de impressão; escolha “Salvar como PDF”.</p></section>}
 {tab==='settings'&&isAdmin&&<section className="panel settings"><div className="page-heading"><button type="button" className="back-button" aria-label="Voltar para construção" onClick={()=>setTab('construction')}><ArrowLeft size={21}/></button><h2>Configurações</h2></div><section className="settings-section"><h3>Orçamento da construção</h3><p className="hint">Informe o valor total previsto para a obra. A barra será calculada com base nas despesas marcadas como pagas.</p><form onSubmit={saveBudget}><label>Orçamento total previsto (R$)<input type="number" min="0" step="0.01" value={budgetForm} onChange={e=>setBudgetForm(e.target.value)} placeholder="Ex.: 10000.00" required/></label><button className="button primary" disabled={savingBudget}>{savingBudget?'Salvando...':'Salvar orçamento'}</button></form><p className="hint">O orçamento é compartilhado entre as contas da família. Não altera os lançamentos já registrados.</p></section><section className="settings-section"><h3>Previsão de recebimentos PIX</h3><p className="hint">Informe quanto você espera receber por PIX. O valor recebido é calculado automaticamente pelas receitas pagas cadastradas com forma de recebimento PIX.</p><form onSubmit={savePixExpected}><label>Valor total de PIX previsto (R$)<input type="number" min="0" step="0.01" value={pixExpectedForm} onChange={e=>setPixExpectedForm(e.target.value)} placeholder="Ex.: 2500.00" required/></label><button className="button primary" disabled={savingPixExpected}>{savingPixExpected?'Salvando...':'Salvar previsão PIX'}</button></form><p className="hint">A previsão é compartilhada entre as contas da família e não cria lançamentos automaticamente.</p></section><section className="settings-section backup-section"><h3><DatabaseBackup size={18}/> Backup dos dados</h3><p className="hint">Salve uma cópia das compras, receitas e do orçamento da construção em um arquivo JSON. O backup fica fora do Firebase e pode ser guardado no celular ou computador.</p><button type="button" className="button primary" onClick={()=>void createBackup()} disabled={backupBusy||!syncReady}>{backupBusy?<span className="button-spinner"/>:<Download size={17}/>} Fazer backup agora</button><div className="restore-row"><label htmlFor="restore-backup-file">Selecionar arquivo para restaurar</label><input id="restore-backup-file" ref={backupFileRef} type="file" accept=".json,application/json" onChange={event=>setRestoreFile(event.target.files?.[0]||null)}/><button type="button" className="button outline" onClick={()=>void restoreBackup()} disabled={!restoreFile||backupBusy}>{backupBusy?'Restaurando...':<><Upload size={17}/> Restaurar backup</>}</button></div><p className="hint">{lastBackup?`Último backup feito neste aparelho: ${new Date(lastBackup).toLocaleString('pt-BR')}`:'Nenhum backup registrado neste aparelho.'}</p><p className="backup-warning">Antes de restaurar, o aplicativo baixa uma cópia dos dados atuais. A restauração substitui os lançamentos e o orçamento compartilhados na nuvem.</p></section></section>}
 </main>
 <nav className={`bottom-nav ${bottomNavVisible?'nav-visible':'nav-hidden'}`} aria-hidden={!bottomNavVisible}><button className={tab==='construction'?'active':''} onClick={()=>setTab('construction')}><Home/><span>Construção</span></button><button className={tab==='reports'?'active':''} onClick={()=>setTab('reports')}><ChartNoAxesColumn/><span>Relatórios</span></button>{isAdmin&&<button className={tab==='settings'?'active':''} onClick={()=>setTab('settings')}><Settings/><span>Configurações</span></button>}</nav>
 </div>
}
function Nav({tab,setTab,isAdmin}:{tab:string;setTab:(x:'construction'|'reports'|'settings')=>void;isAdmin:boolean}){return <div className="nav-links"><button className={tab==='construction'?'active':''} onClick={()=>setTab('construction')}>Construção</button><button className={tab==='reports'?'active':''} onClick={()=>setTab('reports')}>Relatórios</button>{isAdmin&&<button className={tab==='settings'?'active':''} onClick={()=>setTab('settings')}>Configurações</button>}</div>}
function Summary({title,value,icon,tone='dark'}:{title:string;value:number;icon?:React.ReactNode;tone?:string}){return <div className="summary-card"><div><small>{title}</small>{icon&&value!==0&&<span className={`direction ${tone}`}>{icon}</span>}</div><strong>{money(value)}</strong></div>}
