import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, ShieldCheck } from 'lucide-react';
import Logo from '../common/Logo';

export default function PublicFooter() {
  return (
    <footer className="bg-[#101719] text-[#A5A8A9] border-t border-[#303A3D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-4">
            <Logo to="/" />
            <p className="text-sm text-[#A5A8A9] leading-relaxed">
              Crowdsourced Civic Issue Reporting & Resolution Platform engineered for Smart India
              Hackathon (SIH25031). Live municipal operations pilot in Bhopal.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#172124] border border-[#303A3D] text-xs font-mono text-[#23B4AC]">
              <ShieldCheck className="w-4 h-4" />
              URBAN TELEMETRY ONLINE
            </div>
          </div>

          <div>
            <h4 className="text-xs font-mono font-semibold text-[#EDEEEF] uppercase tracking-wider mb-4">
              Operations
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/explore" className="hover:text-[#23B4AC] transition-colors">
                  Explore City Map
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#23B4AC] transition-colors">
                  Citizen Sign In
                </Link>
              </li>
              <li>
                <Link to="/department/login" className="hover:text-[#23B4AC] transition-colors">
                  Department Portal
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-[#23B4AC] transition-colors">
                  Admin Command Portal
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#23B4AC] transition-colors">
                  Citizen Registration
                </Link>
              </li>
              <li>
                <Link to="/citizen/report" className="hover:text-[#23B4AC] transition-colors">
                  Submit Civic Report
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-mono font-semibold text-[#EDEEEF] uppercase tracking-wider mb-4">
              Municipal Divisions
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>Public Works (Roads & Potholes)</li>
              <li>Sanitation & Waste Management</li>
              <li>Water Supply & Pipelines</li>
              <li>Electricity & Streetlights</li>
              <li>Drainage & Stormwater</li>
              <li>Public Infrastructure</li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-mono font-semibold text-[#EDEEEF] uppercase tracking-wider mb-4">
              Command Helpdesk
            </h4>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#23B4AC] shrink-0 mt-0.5" />
                <span>Harshvardhan Complex, Mata Mandir Square, Bhopal, MP 462003</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#23B4AC] shrink-0" />
                <span>+91-755-2550100 (24x7 Civic Cell)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#23B4AC] shrink-0" />
                <span>ops@nagarsetu.gov.in</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#303A3D] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-[#A5A8A9]">
          <p>&copy; {new Date().getFullYear()} NagarSetu Smart City Operations • SIH25031</p>
          <p>SECTOR: BHOPAL MUNICIPAL GRID</p>
        </div>
      </div>
    </footer>
  );
}
