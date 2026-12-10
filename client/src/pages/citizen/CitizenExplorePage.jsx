import DashboardLayout from '../../components/layout/DashboardLayout';
import ExploreIssuesPage from '../public/ExploreIssuesPage';

export default function CitizenExplorePage() {
  return (
    <DashboardLayout
      title="Explore City Issues"
      subtitle="Browse public civic incidents and hotspot clusters across Bhopal"
    >
      <ExploreIssuesPage embedded detailBasePath="/citizen/complaints" />
    </DashboardLayout>
  );
}
