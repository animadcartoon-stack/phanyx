import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { planoTemRecurso } from "@/lib/plano-acesso";
import { OFERTA_PROFETAS_MENORES as oferta } from "@/lib/ibe/profetas-menores-oferta";
import { confirmarPixInstitucionalProfetasMenores } from "@/lib/ibe/profetas-menores-compensacao";
import { normalizarEndToEndPix, valorPixConfere, TIPO_PIX_INSTITUCIONAL } from "@/lib/financeiro/pix-checkout-institucional";
export const dynamic="force-dynamic";
const responder=(dados:unknown,status=200)=>NextResponse.json(dados,{status,headers:{"Cache-Control":"private, no-store"}});
async function autorizado(){const user=await getUserFromToken();return user?.instituicaoId && user.instituicaoId===Number(process.env.IBE_INSTITUICAO_ID) && ["ADMIN","FINANCEIRO"].includes(user.role) && planoTemRecurso(user.plano||"ESSENCIAL","FINANCEIRO")?user:null;}
export async function GET(req:Request){
 try{const u=await autorizado();if(!u)return responder({error:"Sem permissão."},403);
 const historico=new URL(req.url).searchParams.get("historico")==="1";
 const base={tipoIntegracao:TIPO_PIX_INSTITUCIONAL,instituicaoRecebimentoId:u.instituicaoId,matriculaOnlineIbe:{instituicaoId:u.instituicaoId,origem:oferta.origem}};
 const pendentes=await prisma.matriculaOnlineIbePagamento.count({where:{...base,status:{in:["AGUARDANDO_PAGAMENTO","EM_CONCILIACAO"]}}});
 const itens=await prisma.matriculaOnlineIbePagamento.findMany({where:{...base,...(historico?{status:"PAGO"}:{OR:[{status:{in:["AGUARDANDO_PAGAMENTO","EM_CONCILIACAO"]}},{status:"PAGO",matriculaOnlineIbe:{emailAcessoEnviadoEm:null}}]})},orderBy:{createdAt:"desc"},take:100,select:{id:true,valor:true,status:true,contaRecebimentoId:true,pixTitularSnapshot:true,pixBancoSnapshot:true,pixEndToEndId:true,createdAt:true,expiraEm:true,matriculaOnlineIbe:{select:{nome:true,email:true,externalReference:true,emailAcessoEnviadoEm:true}}}});
 return responder({itens,pendentes});}catch{return responder({error:"Não foi possível consultar os pedidos PIX."},500);}
}
export async function POST(req:Request){
 try{const u=await autorizado();if(!u)return responder({error:"Sem permissão."},403);
 if(process.env.VERCEL_ENV==="preview")return responder({error:"A prévia não confirma recebimentos."},403);
 const b=await req.json().catch(()=>null);const referencia=normalizarEndToEndPix(b?.endToEndId);
 if(!b||typeof b.id!=="string"||b.id.length>100||b.creditoConferido!==true||!referencia)return responder({error:"Informe o EndToEndId do PIX recebido e confirme a conferência no extrato."},400);
 const parte=await prisma.matriculaOnlineIbePagamento.findFirst({where:{id:b.id,tipoIntegracao:TIPO_PIX_INSTITUCIONAL,instituicaoRecebimentoId:u.instituicaoId,matriculaOnlineIbe:{instituicaoId:u.instituicaoId,origem:oferta.origem}}});
 if(!parte||!parte.contaRecebimentoId)return responder({error:"Pedido PIX não encontrado."},404);
 if(!valorPixConfere(b.valor,parte.valor))return responder({error:"O valor efetivamente recebido deve coincidir com o pedido."},400);
 const resultado=await confirmarPixInstitucionalProfetasMenores(parte,{referencia,responsavelId:u.id,instituicaoId:u.instituicaoId,valor:Number(b.valor),contaId:parte.contaRecebimentoId});
 return responder(resultado);
 }catch(e){console.error("Falha confirmação PIX institucional",e instanceof Error?e.name:"erro");return responder({error:"Não foi possível concluir. Confira o vínculo, a referência do PIX e a matrícula; não faça outra cobrança."},409);}
}
