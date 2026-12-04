import { SaveProjectInput } from './types/sanityTypes'
import { sanityClient } from './sanityClient'

// helper function to get Project by messageID (i.e. email ID)
export async function getProjectByMessageId(
  sourceMessageId: string
) {
  return await sanityClient.fetch(
    `*[
      _type == "project" &&
      graphMessageId == $sourceMessageId
    ][0]`,
    { sourceMessageId }
  )
}

export interface ImageDownloadResult {
  assetId: string;
  mimeType: string;
  base64: string;
}

export async function getImagesByAssetId(
  assetIds: string[]
): Promise<ImageDownloadResult[]> {
  if (!assetIds.length) return [];

  // 1. Fetch all asset URLs in a single GROQ query
  const assets = await sanityClient.fetch<
    Array<{ _id: string; url: string; mimeType?: string }>
  >(
    `*[_type == "sanity.imageAsset" && _id in $assetIds]{
      _id,
      url,
      mimeType
    }`,
    { assetIds }
  );

  // Preserve the original assetIds order
  const assetById = new Map(assets.map((asset) => [asset._id, asset]));

  // 2. Download each image in parallel and convert to base64
  return Promise.all(
    assetIds.map(async (id) => {
      const asset = assetById.get(id);
      if (!asset) {
        throw new Error(`Sanity image asset not found: ${id}`);
      }

      const response = await fetch(asset.url);
      if (!response.ok) {
        throw new Error(`Failed to download image ${id}: ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();

      return {
        assetId: id,
        mimeType: asset.mimeType || 'image/jpeg',
        base64: Buffer.from(arrayBuffer).toString('base64'),
      };
    })
  );
}


export interface GraphSanityImage {
  assetId: string;
  url: string;
  mimeType: string;
  index: number;
  base64: string;
}

export async function getImagesByMessageId(
  graphMessageId: string
): Promise<GraphSanityImage[]> {
  const assets = await sanityClient.fetch<
    Array<{ _id: string; url: string; mimeType: string; label?: string }>
  >(
    `*[_type == "sanity.imageAsset" && source.id == $graphMessageId]{
      _id,
      url,
      mimeType,
      label
    }`,
    { graphMessageId }
  );

  // Guarantee exact original index order so Gemini's heroImageIndex & imageAltText[idx] align
  const sorted = assets.sort(
    (a, b) => Number(a.label ?? 0) - Number(b.label ?? 0)
  );

  // Download each image and convert to base64 in memory for Gemini
  return Promise.all(
    sorted.map(async (asset, fallbackIdx) => {
      const res = await fetch(asset.url);
      if (!res.ok) {
        throw new Error(`Failed to fetch Sanity asset ${asset._id}: ${res.status}`);
      }
      const arrayBuffer = await res.arrayBuffer();

      return {
        assetId: asset._id,
        url: asset.url,
        mimeType: asset.mimeType || 'image/jpeg',
        index: Number(asset.label ?? fallbackIdx),
        base64: Buffer.from(arrayBuffer).toString('base64'),
      };
    })
  );
}

export interface _singleImage {
  buffer: Buffer;
  filename?: string;
  contentType?: string;
}

export async function uploadImagesToSanity(
  images: _singleImage[],
  graphMessageId: string,
  fallbackPrefix = 'project-image'
): Promise<string[]> {
  if (!images.length) return [];

  // 1. Check if Sanity already has uploaded assets for this exact graphMessageId
  const existingAssets = await sanityClient.fetch<
    Array<{ _id: string; label?: string }>
  >(
    `*[_type == "sanity.imageAsset" && source.id == $graphMessageId]{
      _id,
      label
    }`,
    { graphMessageId }
  );

  // If all images for this email were already uploaded, reuse them in exact index order
  if (existingAssets.length === images.length) {
    console.log(
      `[sanity] Reusing ${existingAssets.length} existing image assets for message ${graphMessageId}`
    );
    return existingAssets
      .sort((a, b) => Number(a.label ?? 0) - Number(b.label ?? 0))
      .map((asset) => asset._id);
  }

  // 2. Otherwise upload and tag each asset with graphMessageId + index
  return Promise.all(
    images.map(async (img, idx) => {
      const asset = await sanityClient.assets.upload('image', img.buffer, {
        filename: img.filename || `${fallbackPrefix}-${idx + 1}.jpg`,
        contentType: img.contentType || 'image/jpeg',
        label: String(idx),
        source: {
          name: 'microsoft-graph',
          id: graphMessageId,
        },
      });

      // Ensure metadata is set even if Sanity deduplicated an identical binary file
      if (asset.source?.id !== graphMessageId || asset.label !== String(idx)) {
        await sanityClient
          .patch(asset._id)
          .set({
            label: String(idx),
            source: {
              name: 'microsoft-graph',
              id: graphMessageId,
            },
          })
          .commit();
      }

      return asset._id;
    })
  );
}

function toSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96) || `project-${Date.now()}`
  )
}

function makeKey(prefix: string, index: number): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 8)}`
}

async function resolveChildSolutionIds(requestedIds?: string[]): Promise<string[]> {
  if (requestedIds && requestedIds.length > 0) {
    // Verify requested IDs actually belong to child solutions
    const validIds = await sanityClient.fetch<string[]>(
      `*[_type == "solution" && solutionType == "child" && _id in $ids]._id`,
      { ids: requestedIds }
    )
    if (validIds.length > 0) return validIds
  }

  // Optional configured fallback child solution ID for pilot drafts
  if (process.env.DEFAULT_CHILD_SOLUTION_ID) {
    return [process.env.DEFAULT_CHILD_SOLUTION_ID]
  }

  // Fallback to first available child solution in Sanity so draft creation succeeds
  const firstChildId = await sanityClient.fetch<string | null>(
    `*[_type == "solution" && solutionType == "child"] | order(_createdAt asc)[0]._id`
  )

  if (!firstChildId) {
    throw new Error(
      'No child solution found in Sanity (solutionType == "child"). Set DEFAULT_CHILD_SOLUTION_ID or create one first.'
    )
  }

  return [firstChildId]
}

export async function createProjectInSanity(input: SaveProjectInput){
  
  const assetIds = input.imageAssetIds
  if (assetIds.length === 0) {
    throw new Error('At least one image is required to populate heroImage.')
  }

  // // Idempotency guard: avoid duplicating a project for the same email message
  // const existingId = await sanityClient.fetch<string | null>(
  //   `*[_type == "project" && sourceMessageId == $msgId][0]._id`,
  //   { msgId: input.sourceMessageId }
  // )
  // if (existingId) {
  //   return { documentId: existingId, skippedDuplicate: true }
  // }

  // Build an O(1) lookup map from assetId -> alt text
  const altByAssetId = new Map(
    (input.imageAlts ?? []).map((item) => [item.assetId, item.alt])
  );

  // Validate heroImageId exists in assetIds, falling back to the first assetId if needed
  const heroAssetId = assetIds.includes(input.heroImageId)
    ? input.heroImageId
    : assetIds[0];

  // Remove the heroImage from the gallery
  const galleryAssetIds = assetIds.filter((id) => id !== heroAssetId);

  const resolvedSolutionIds = await resolveChildSolutionIds(input.relatedSolution);

  const baseId = `project-${input.sourceMessageId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-32) || Date.now()}`;
  const docId = input.asDraft ? `drafts.${baseId}` : baseId;

  const doc = {
    _id: docId,
    _type: 'project' as const,
    graphMessageId: input.sourceMessageId,
    title: input.title.trim(),
    slug: {
      _type: 'slug' as const,
      current: toSlug(input.title),
    },
    publishDate: input.publishDate || new Date().toISOString(),
    heroImage: {
      _type: 'imageWithAlt',
      image: {
        _type: 'image',
        asset: {
          _type: 'reference',
          _ref: heroAssetId,
        },
      },
      alt: altByAssetId.get(heroAssetId) || `${input.title.trim()} hero photo`,
    },
    gallery: galleryAssetIds.map((assetId, index) => ({
      _key: makeKey('gal', index),
      _type: 'imageWithAlt',
      image: {
        _type: 'image',
        asset: {
          _type: 'reference',
          _ref: assetId,
        },
      },
      alt: altByAssetId.get(assetId) || `${input.title.trim()} photo ${index + 1}`,
    })),
    summary: input.summary.trim(),
    solutions: resolvedSolutionIds.map((id, index) => ({
      _key: makeKey('sol', index),
      _type: 'reference',
      _ref: id,
    })),
    machineBrands: (input.relatedMachineBrand ?? []).map((id, index) => ({
      _key: makeKey('eqp', index),
      _type: 'reference',
      _ref: id,
    })),
  };

  const created = await sanityClient.createOrReplace(doc);
  return {
    documentId: created._id, skippedDuplicate: false
  };
}