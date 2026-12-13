export type IntegrationStatus =
  | 'Preparada'
  | 'No conectado'
  | 'Local'
  | 'Conectado'
  | 'Activo'
  | 'Desactivado';

export interface Integration {
  id: string;
  name: string;
  description: string;
  status: IntegrationStatus;
  detail: string;
  requirements: string[];
}

export type AutomationStatus =
  | 'Propuesto'
  | 'Borrador'
  | 'Desactivado'
  | 'Preparada'
  | 'Activo';

export interface Automation {
  id: string;
  name: string;
  description: string;
  trigger: string;
  status: AutomationStatus;
  safeguard: string;
}
