import { EmptyScreen } from '@/ui';

/** Any address that does not exist. */
export default function NotFound() {
  return <EmptyScreen title="Page not found" message="This page does not exist. The link may be old or incomplete." />;
}
