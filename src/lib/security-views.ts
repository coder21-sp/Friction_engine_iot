import { Activity, ChartNoAxesCombined, Cpu, FlaskConical, LayoutDashboard, Play, ShieldAlert } from 'lucide-react';

export const SECURITY_VIEWS = [
  { id: 'overview', title: 'Security Overview', href: '/iot-security', icon: LayoutDashboard },
  { id: 'live', title: 'Live Monitoring', href: '/iot-security/live', icon: Activity },
  { id: 'threats', title: 'Threat Events', href: '/iot-security/threats', icon: ShieldAlert },
  { id: 'replay', title: 'Dataset Replay', href: '/iot-security/replay', icon: Play },
  { id: 'hfs', title: 'HFS Analysis', href: '/iot-security/hfs', icon: ChartNoAxesCombined },
  { id: 'models', title: 'Model Evaluation', href: '/iot-security/models', icon: FlaskConical },
  { id: 'devices', title: 'Device Inventory', href: '/iot-security/devices', icon: Cpu },
] as const;

export type SecurityView = (typeof SECURITY_VIEWS)[number]['id'];
