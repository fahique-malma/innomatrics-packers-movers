import React from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Camera,
  CarFront,
  Check,
  ClipboardList,
  Clock3,
  FileText,
  House,
  Inbox,
  Lightbulb,
  LayoutDashboard,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Paperclip,
  Phone,
  ReceiptText,
  Settings,
  ShieldCheck,
  Star,
  Truck,
  Users,
  Wrench,
} from "lucide-react";

const ICONS = {
  alert: AlertTriangle,
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  building: Building2,
  calendar: CalendarDays,
  camera: Camera,
  car: CarFront,
  check: Check,
  checklist: ClipboardList,
  clock: Clock3,
  file: FileText,
  house: House,
  inbox: Inbox,
  dashboard: LayoutDashboard,
  lightbulb: Lightbulb,
  mail: Mail,
  mapPin: MapPin,
  message: MessageCircle,
  package: Package,
  attachment: Paperclip,
  phone: Phone,
  receipt: ReceiptText,
  settings: Settings,
  shield: ShieldCheck,
  star: Star,
  truck: Truck,
  users: Users,
  tools: Wrench,
};

const UiIcon = ({ name, size = 20, strokeWidth = 1.8, className }) => {
  const Icon = ICONS[name];
  if (!Icon) {
    throw new Error(`Unknown UI icon: ${name}`);
  }

  return (
    <Icon
      aria-hidden="true"
      focusable="false"
      className={className}
      size={size}
      strokeWidth={strokeWidth}
    />
  );
};

export default UiIcon;
