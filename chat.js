import {millis,safeError,esc} from './core.js';
import {photoReference,samePhoto} from './media-model.js';
export const CHAT_LIMIT=4000,CHAT_PAGE=50;
const REPLY_LIMIT=120,REPLY_ID=/^[A-Za-z0-9_-]{1,128}$/;
export function chatText(value){if(typeof value!=='string'||!value.trim()||value.length>CHAT_LIMIT)throw safeError('Write a message, up to 4,000 characters.');return value.trim();}
export function chatContent(text,photo=null){
 let image;try{image=photoReference(photo);}catch{throw safeError('Choose a valid photo again.');}
 if(!image)return {text:chatText(text)};
 if(typeof text!=='string'||text.length>CHAT_LIMIT)throw safeError('Keep the caption within 4,000 characters.');
 return {text:text.trim(),photo:image};
}
export function chatPhoto(message){try{return photoReference(message?.photo);}catch{return null;}}
export function chatPreview(message){return message?.photo?(message.text?'Photo · '+message.text:'Sent a photo'):String(message?.text||'');}
export const isChatReplyId=id=>typeof id==='string'&&REPLY_ID.test(id);
export function chatReplyFrom(message){
 if(!isChatReplyId(message?.id)||!isChatReplyId(message?.senderId)||typeof message.text!=='string')return null;
 const photo=!!chatPhoto(message),text=[...message.text].slice(0,REPLY_LIMIT).join('');
 return text||photo?{messageId:message.id,senderId:message.senderId,text,photo}:null;
}
export function chatReply(message){
 const r=message?.reply;
 return r&&isChatReplyId(r.messageId)&&isChatReplyId(r.senderId)&&typeof r.text==='string'&&[...r.text].length<=REPLY_LIMIT&&typeof r.photo==='boolean'&&(r.text||r.photo)?r:null;
}
export function chatOrder(a,b){const x=a.createdAt,y=b.createdAt;const time=x&&y&&typeof x.seconds==='number'&&typeof y.seconds==='number'?x.seconds-y.seconds||(x.nanoseconds||0)-(y.nanoseconds||0):millis(x)-millis(y);return time||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);}
export function chatVisibleProgress(row,viewport,previous={}){const top=row.top>=viewport.top&&row.top<viewport.bottom,bottom=row.bottom>viewport.top&&row.bottom<=viewport.bottom;return {top:!!previous.top||top,bottom:!!previous.bottom||bottom};}
export function chatMatches(message,query){return String(message.text||'').toLocaleLowerCase().includes(String(query).trim().toLocaleLowerCase());}
export function chatHighlight(text,query){
 const term=String(query||'').trim();text=String(text||'');if(!term)return esc(text);
 const pattern=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu');let result='',start=0;
 for(const match of text.matchAll(pattern)){result+=esc(text.slice(start,match.index))+'<mark>'+esc(match[0])+'</mark>';start=match.index+match[0].length;}
 return result+esc(text.slice(start));
}
export function chatIsRead(message){return !!message.readBy&&message.readBy!==message.senderId&&message.readRevision===message.revision;}
export function planChatSend(old,uid,text,photo=null,replyId=null,replySource=null){
 const content=chatContent(text,photo);
 if(content.photo&&!content.photo.path.startsWith('media/'+uid+'/'))throw safeError('Choose a photo uploaded by your account.');
 if(old){
  if(old.senderId===uid&&old.revision===1&&old.text===content.text&&samePhoto(old.photo,content.photo)&&(old.reply?.messageId??null)===replyId)return null;
  throw safeError('This message was already saved and changed. Check the conversation before sending again.');
 }
 const reply=replyId===null?null:chatReplyFrom(replySource);
 if(replyId!==null&&reply?.messageId!==replyId)throw safeError('The original message is unavailable. Clear the reply to send a new message.');
 return {senderId:uid,...content,...(reply?{reply}:{}),revision:1,editedAt:null,pinned:false,pinRevision:0,pinnedBy:null,pinnedAt:null,readBy:null,readAt:null,readRevision:0};
}
export function planChatEdit(old,uid,text,revision){if(!old||old.senderId!==uid)throw safeError('You can edit only your own messages.');text=chatContent(text,old.photo).text;if(old.revision!==revision)throw safeError('This message changed on another device. Your draft is still here. Reopen the message for its latest text.');if(text===old.text)return null;return {text,revision:revision+1,readBy:null,readAt:null,readRevision:0};}
export function planChatPin(old,uid,pinned,revision){if(!old||typeof pinned!=='boolean')throw safeError('Open a saved message first.');if(old.pinned===pinned)return null;if(old.pinRevision!==revision)throw safeError('The pin changed on another device. Open this message again.');return {pinned,pinRevision:revision+1,pinnedBy:uid};}
export function planChatRead(old,uid,revision){if(!old||old.senderId===uid||old.revision!==revision||chatIsRead(old))return null;return {readBy:uid,readRevision:revision};}
