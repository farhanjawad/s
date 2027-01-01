import { NoticeManager } from "@scientica/console/components/NoticeManager";
import { getNoticePageData } from "@scientica/console/lib/console/noticeActions";

export const dynamic = "force-dynamic";

export default async function AdminNoticesPage() {
  const data = await getNoticePageData();
  return (
    <section>
      <h1>Notices</h1>
      <NoticeManager {...data} />
    </section>
  );
}
