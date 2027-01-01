import { brandLogoOf, logoReadsOn, pickLogo, pickLogoOnPlate, LOGO_PLACE_BG, type BrandLogo } from './brandLogoPick.ts'

/**
 * A pro's brand logo for something the server sends or builds for them (an invoice, an estimate, an
 * email, a home-screen icon). The database function applies the plan and the pro's choices; the copy is
 * then picked by measured contrast with what it will sit on. Only a picture in that pro's own folder of
 * this project's card files is ever returned, so nothing here can point at an outside address.
 */
type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }> }

export function ownLogoUrl(url: string, userId: string, base = Deno.env.get('SUPABASE_URL') ?? ''): boolean {
  return !!base && url.startsWith(`${base.replace(/\/$/, '')}/storage/v1/object/public/card-assets/${userId}/`)
}

/** Vector logos do not show in most mail apps or as app icons. */
const isVector = (url: string) => /\.svg(\?|$)/i.test(url)
const usable = (url: string | null | undefined, userId: string, raster?: boolean): url is string =>
  !!url && ownLogoUrl(url, userId) && !(raster && isVector(url))

async function readBrand(client: RpcClient, userId: string): Promise<BrandLogo | null> {
  try {
    const { data, error } = await client.rpc('get_brand_logo', { p_user_id: userId })
    return error ? null : brandLogoOf(data)
  } catch {
    return null
  }
}

/** The copy for a fixed background. With mustRead, nothing is returned when no copy would be seen there. */
export async function proLogoFor(
  client: RpcClient,
  userId: string | null | undefined,
  opts: { background?: string; /** Only a PNG, JPG, WebP or GIF will do. */ raster?: boolean; mustRead?: boolean } = {},
): Promise<string | null> {
  if (!userId) return null
  const brand = await readBrand(client, userId)
  const background = opts.background ?? LOGO_PLACE_BG.invoice
  const url = opts.mustRead ? logoReadsOn(brand, background) : pickLogo(brand, background)
  return usable(url, userId, opts.raster) ? url : null
}

/** For a page or an email that gives the logo its own small backing: the copy and the backing it reads on. */
export async function proLogoOnPlate(
  client: RpcClient,
  userId: string | null | undefined,
  opts: { raster?: boolean } = {},
): Promise<{ url: string; plate: string } | null> {
  if (!userId) return null
  const mark = pickLogoOnPlate(await readBrand(client, userId))
  return mark && usable(mark.url, userId, opts.raster) ? { url: mark.url, plate: mark.plate } : null
}
