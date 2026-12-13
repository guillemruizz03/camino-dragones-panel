import 'server-only';
import type { Automation, Integration } from '@/types';
import { getRepository } from '@/lib/repository';

export interface IntegrationsOverview {
  integrations: Integration[];
  automations: Automation[];
}

export async function getIntegrationsOverview(): Promise<IntegrationsOverview> {
  const repository = getRepository();
  const [integrations, automations] = await Promise.all([
    repository.listIntegrations(),
    repository.listAutomations(),
  ]);

  return { integrations, automations };
}
