import '../admin.css';
import { AdminProvider } from '../services/adminStore';

export default function AdminShellWrapper({ children }) {
  return <AdminProvider>{children}</AdminProvider>;
}
