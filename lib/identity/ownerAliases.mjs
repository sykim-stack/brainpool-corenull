// lib/identity/ownerAliases.mjs
// 로그인리스 owner 연결(alias) 읽기 확장.
//
// 같은 사람이 앱마다 다른 owner_key를 갖고 있다가 link ticket으로
// 이어지면, 받는 쪽의 기존 owner는 기록을 병합하지 않은 채 alias로
// 연결된다(corenull_owner_identities, provider='owner_alias',
// owner_key=primary, provider_sub=alias owner_key).
// 읽을 때는 양방향으로 따라가 같은 주인의 기록을 함께 보여주고,
// 쓰기는 언제나 primary owner_key 그대로다.
//
// fail-soft: 조회가 실패하면 입력 집합을 그대로 돌려준다.
// alias를 못 읽는다고 기존 화면이 깨지면 안 된다.

const ALIAS_PROVIDER = 'owner_alias'
const MAX_ROUNDS = 2

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string[]} ownerKeys
 * @returns {Promise<string[]>} 입력 + alias로 이어진 owner_key 집합
 */
export async function expandOwnerAliases(supabase, ownerKeys) {
  const seed = [...new Set((ownerKeys || []).filter((k) => typeof k === 'string' && k.trim()))]
  if (!supabase || seed.length === 0) return seed

  const known = new Set(seed)
  let frontier = seed

  try {
    for (let round = 0; round < MAX_ROUNDS && frontier.length > 0; round += 1) {
      // 양방향: primary 쪽 행(owner_key ∈ frontier → provider_sub)과
      // alias 쪽 행(provider_sub ∈ frontier → owner_key)을 함께 찾는다.
      const [asPrimary, asAlias] = await Promise.all([
        supabase
          .from('corenull_owner_identities')
          .select('owner_key, provider_sub')
          .eq('provider', ALIAS_PROVIDER)
          .in('owner_key', frontier),
        supabase
          .from('corenull_owner_identities')
          .select('owner_key, provider_sub')
          .eq('provider', ALIAS_PROVIDER)
          .in('provider_sub', frontier),
      ])
      if (asPrimary.error || asAlias.error) return [...known]

      const next = []
      for (const row of [...(asPrimary.data || []), ...(asAlias.data || [])]) {
        for (const key of [row?.owner_key, row?.provider_sub]) {
          if (typeof key === 'string' && key.trim() && !known.has(key)) {
            known.add(key)
            next.push(key)
          }
        }
      }
      frontier = next
    }
  } catch {
    return [...known]
  }

  return [...known]
}
