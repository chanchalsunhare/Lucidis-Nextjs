export * from './types';
export { smsAdapter, SMSChannelAdapter } from './sms';
export { whatsappAdapter, WhatsAppChannelAdapter } from './whatsapp';
export { emailAdapter, EmailChannelAdapter } from './email';
export { voiceAdapter, VoiceChannelAdapter } from './voice';
export { avatarAdapter, AvatarChannelAdapter } from './avatar';
export { webchatAdapter, WebChatChannelAdapter } from './webchat';

import { IChannelAdapter, ChannelType } from './types';
import { smsAdapter } from './sms';
import { whatsappAdapter } from './whatsapp';
import { emailAdapter } from './email';
import { voiceAdapter } from './voice';
import { avatarAdapter } from './avatar';
import { webchatAdapter } from './webchat';

const adapters = new Map<ChannelType, IChannelAdapter>();
adapters.set('sms', smsAdapter);
adapters.set('whatsapp', whatsappAdapter);
adapters.set('email', emailAdapter);
adapters.set('voice', voiceAdapter);
adapters.set('avatar', avatarAdapter);
adapters.set('webchat', webchatAdapter);

export function getChannelAdapter(channel: ChannelType): IChannelAdapter | undefined {
  return adapters.get(channel);
}

export function getAllAdapters(): IChannelAdapter[] {
  return Array.from(adapters.values());
}

export function getConfiguredAdapters(): IChannelAdapter[] {
  return getAllAdapters().filter(adapter => adapter.isConfigured());
}
