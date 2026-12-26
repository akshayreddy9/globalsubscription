import renderImage from "../opengraph-image";

/** The product's share image at a fixed address, for the structured data Google reads (see productLd). */
export async function GET(_request: Request, { params }: RouteContext<"/product/[slug]/share-image">): Promise<Response> {
  return renderImage({ params });
}
