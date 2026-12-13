import ServerYardPage from './ServerYardPage'

export default async function YardPage({
  searchParams,
}: {
  searchParams: Promise<{ house?: string }>
}) {
  const { house } = await searchParams
  return <ServerYardPage preferredHouseId={house} />
}
