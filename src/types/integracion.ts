export type IntegrationStatus = 'Preparada' | 'No conectado' | 'Local';

export interface Integration {
  id: string;
  name: string;
  description: string;
  status: IntegrationStatus;
  detail: string;
  requirements: string[];
}

export type AutomationStatus = 'Propuesto' | 'Borrador' | 'Desactivado';

export interface Automation {
  id: string;
  name: string;
  description: string;
  trigger: string;
  status: AutomationStatus;
  safeguard: string;
}
