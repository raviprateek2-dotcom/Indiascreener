import { connection } from 'next/server';
import ScreensClient from './ScreensClient';

export default async function ScreensPage() {
  await connection();
  return <ScreensClient />;
}
