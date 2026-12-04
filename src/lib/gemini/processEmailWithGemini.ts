import { genAI, DEFAULT_MODEL } from './config'
import { sanityClient } from '@/lib/sanityClient'
import { SchemaType, ObjectSchema } from '@google/generative-ai'
import { llmOutput } from '@/lib/types/llmTypes'
import { SolutionType, MachineBrandType } from '@/lib/types/sanityTypes'
import * as gType from '@/lib/types/graphTypes'
import { getImagesByAssetId } from '@/lib/sanity-io'
import * as record from '@/lib/processing-record'


// Define the structured response schema for Gemini
const geminiResponseSchema: ObjectSchema = {
  type: SchemaType.OBJECT,
  properties: {
    title: {
      type: SchemaType.STRING,
      description: 'The project title derived from email content'
    },
    summary: {
      type: SchemaType.STRING,
      description: 'A concise project overview/scope extracted from the email'
    },
    heroImageId: {
      type: SchemaType.STRING,
      description: 'Exact Sanity assetId of the image selected as the hero image'
    },
    imageAlts: {
      type: SchemaType.ARRAY,
      description: 'Descriptive alt text paired with each provided image assetId',
      items: {
        type: SchemaType.OBJECT,
        properties: {
          assetId: {
            type: SchemaType.STRING,
            description: 'The exact Sanity assetId provided in the label above the image',
          },
          alt: {
            type: SchemaType.STRING,
            description: 'Descriptive alt text for this specific image',
          },
        },
        required: ['assetId', 'alt'],
      },
    },
    relatedSolution: {
      type: SchemaType.OBJECT,
      nullable: true,
      description: 'Matching solution from ExistingSolutions, or null if none match',
      properties: {
        id: { type: SchemaType.STRING },
        name: { type: SchemaType.STRING },
      },
      required: ['id', 'name'],
    },
    relatedMachineBrand: {
      type: SchemaType.OBJECT,
      nullable: true,
      description: 'Matching brand from ExistingMachineBrands, or null if none match',
      properties: {
        id: { type: SchemaType.STRING },
        name: { type: SchemaType.STRING },
      },
      required: ['id', 'name'],
    },
    newSolution: {
      type: SchemaType.OBJECT,
      nullable: true,
      description: 'Suggested new solution name if relatedSolution is null, otherwise null',
      properties: {
        name: { type: SchemaType.STRING },
      },
      required: ['name'],
    },
    newMachineBrand: {
      type: SchemaType.OBJECT,
      nullable: true,
      description: 'Suggested new machine brand name if a brand is mentioned and relatedMachineBrand is null, otherwise null',
      properties: {
        name: { type: SchemaType.STRING },
      },
      required: ['name'],
    },
  },
  required: [
    'title',
    'summary',
    'heroImageId',
    'imageAlts',
    'relatedSolution',
    'relatedMachineBrand',
    'newSolution',
    'newMachineBrand',
  ],
}

/**
 * Process an email using Gemini AI to extract project information
 * @param emailSubject - The subject line of the email
 * @param emailBody - The body content of the email  
 * @param images - Array of image data from the email
 * @returns Promise resolving to structured project data
 */

export async function processEmailWithGemini(
  emailData: gType.FetchedEmailResult): Promise<llmOutput> {
  
  // email components
  const emailSubject = emailData.message.subject || ''
  const emailBody = emailData.message.body?.content || ''

  const images = await getImagesByAssetId(emailData.imageAssetIds)
  const imageParts = images.flatMap((img) => [
    { text: `Image assetId: ${img.assetId}` },
    {
      inlineData: {
        data: img.base64,
        mimeType: img.mimeType,
      },
    },
  ]);
  
  // Get existing taxonomy from Sanity
  const [existingSolutions, existingMachineBrands] = await Promise.all([
    sanityClient.fetch(
      `*[_type == "solution" && solutionType == "child"] { _id, title }`
    ),
    sanityClient.fetch(`*[_type == "machineBrand"] { _id, brandName }`)
  ])

  console.log('Existing Solutions:', existingSolutions)
  console.log('Existing Machine Brands:', existingMachineBrands)  



  // Construct prompt for Gemini
  const prompt = `
You are an expert content processor that extracts structured information from email messages about engineering projects.

Given the following email context:
Subject: ${emailSubject}
Body: ${emailBody}
and the attached images (each preceded by a text label formatted as "Image assetId: <id>").

and the following existing taxonomy from Sanity:
ExistingSolutions:
${existingSolutions.map((s: SolutionType) => `- ${s._id}: ${s.title}`).join('\n')}

ExistingMachineBrands:
${existingMachineBrands.map((e: MachineBrandType) => `- ${e._id}: ${e.brandName}`).join('\n')}

Please extract and structure the following information:
1. A suitable project title.
2. A concise summary of the project.
3. Identify whether this project matches one of the ExistingSolutions and store its id and name in relatedSolution. If the project does not match an existing solution, you must provide a new solution name in newSolution.
4. Identify whether this project matches one of the ExistingMachineBrands and store its id and name in relatedMachineBrand. If the project does not match an existing brand and the input contains a brand name or acronym, you must provide a new brand name in newMachineBrand.
5. Select which attached image is most suitable as the project hero image and return its exact assetId in heroImageId.
6. Generate descriptive alt text for every attached image and return each pair as { "assetId": "<exact assetId>", "alt": "<description>" } inside imageAlts.

For Hero Image (heroImageId):
  Return the exact "assetId" string from the label immediately preceding your chosen image.

  Prioritise:
  1. Complete view of the repaired or fabricated item.
  2. Finished work over in-progress work.
  3. Good lighting.
  4. Minimal workshop clutter.
  5. Equipment clearly visible.

  Avoid:
  - close-up weld shots
  - paperwork
  - screenshots
  - logos
  - signatures
  - photos with people dominating the frame

For Alt Text (imageAlts):
  Include an entry for every attached image using its exact "assetId".
  Good example:
  "Completed CAT 390 excavator bucket rebuild ready for service"

  Poor example:
  "Photo 1"

Ensure that:
- heroImageId and every assetId in imageAlts match one of the exact provided Image assetId labels
- If the email mentions a machine brand (e.g. Caterpillar, Komatsu, Hitachi) and it does NOT appear in ExistingMachineBrands, you MUST populate newMachineBrand with { "name": "<Brand Name>" }. Do not omit both relatedMachineBrand and newMachineBrand when a brand is mentioned.
- Similarly, if no ExistingSolutions entry matches, you MUST populate newSolution with { "name": "<Solution Name>" }.
- The title is appropriate for an engineering project
- The summary is concise but informative
- At least one solution (relatedSolution or newSolution) is provided
- Ignore email signatures, phone numbers, email addresses, confidentiality notices, legal disclaimers, sender contact details, and quoted email chains
`
  const MODELS_TO_TRY = [
    DEFAULT_MODEL,
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
  ];

  let result;
  let lastError: unknown;

  for (const modelName of MODELS_TO_TRY) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: geminiResponseSchema,
        },
      });

      result = await model.generateContent([prompt, ...imageParts]);
      console.log(`[gemini] Successfully processed with model: ${modelName}`);
      break;
      
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status === 503 || status === 429) {
        console.warn(
          `[gemini] Model ${modelName} returned ${status}, falling back to next model...`
        );
        continue;
      }
      throw err;
    }
  }

  if (!result) {
    throw lastError;
  }

  // Parse structured JSON response and guard heroImageId
  const response = await result.response;
  const json = JSON.parse(response.text()) as llmOutput;

  if (
    emailData.imageAssetIds.length > 0 &&
    !emailData.imageAssetIds.includes(json.heroImageId)
  ) {
    console.warn(
      `[gemini] Unrecognized heroImageId "${json.heroImageId}", falling back to first asset.`
    );
    json.heroImageId = emailData.imageAssetIds[0];
  }

  console.log('relatedSolution:', json.relatedSolution);
  console.log('relatedMachineBrand:', json.relatedMachineBrand);
  console.log('newMachineBrand:', json.newMachineBrand);
  console.log('newSolution:', json.newSolution);
  console.log('Full Gemini response:', JSON.stringify(json, null, 2));

  await record.updateProcessingRecord({
    sourceMessageId: emailData.messageId,
    processingStage: 'llmComplete',
    llmResponse: json
  })

  return json;
}