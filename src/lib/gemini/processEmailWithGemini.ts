import { genAI, DEFAULT_MODEL } from './config'
import { sanityClient } from '../createSanityProject'
import { CreateProjectInput } from '../types/sanityTypes'
import { SchemaType, ObjectSchema, ArraySchema, StringSchema } from '@google/generative-ai'
import { GeminiProjectData } from '../types/llmTypes'
import { IncomingImage } from "../types/graphTypes";

// Define the structured response schema for Gemini
const projectResponseSchema: ObjectSchema = {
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
    heroImageIndex: {
      type: SchemaType.NUMBER,
      description: 'Zero-based index of the image selected as the hero image'
    },
    imageAltText: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.STRING
      } as StringSchema,
      description: 'Alt text for each attached image in the same order as provided'
    },
    relatedSolution: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          name: { type: SchemaType.STRING }
        },
        required: ['id']
      } as ObjectSchema,
      description: 'Array of solution references (child solutions) for the project'
    },
    relatedMachineBrand: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          name: { type: SchemaType.STRING }
        },
        required: ['id']
      } as ObjectSchema,
      description: 'Array of equipment type references for the project'
    },
    newMachineBrand: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
        },
        required: ['name']
      } as ObjectSchema,
      description: 'Array of new equipment types to be created in Sanity'
    }
  },
  required: [
    'title',
    'summary',
    'heroImageIndex',
    'imageAltText',
    'relatedSolution'
  ]
}

/**
 * Process an email using Gemini AI to extract project information
 * @param emailSubject - The subject line of the email
 * @param emailBody - The body content of the email  
 * @param images - Array of image data from the email
 * @returns Promise resolving to structured project data
 */
export async function processEmailWithGemini(
  emailSubject: string,
  emailBody: string,
  images: IncomingImage[]
): Promise<GeminiProjectData> {
  try {
    // Query existing taxonomy from Sanity
    const [solutions, machineBrands] = await Promise.all([
      sanityClient.fetch(
        `*[_type == "solution" && solutionType == "child"] { _id, name }`
      ),
      sanityClient.fetch(`*[_type == "machineBrand"] { _id, name }`)
    ])

    // Validate that we have at least one child solution
    if (!solutions || solutions.length === 0) {
      throw new Error('No child solutions found in Sanity. At least one is required.')
    }

    // Prepare context for Gemini
    const context = {
      emailSubject,
      emailBody,
      images: images.map((img, index) => ({
        filename: img.filename,
        contentType: img.contentType,
        index
      })),
      existingSolutions: solutions,
      existingmachineBrands: machineBrands
    }

    // Create the Gemini model with structured output configuration
    const model = genAI.getGenerativeModel({
      model: DEFAULT_MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: projectResponseSchema
      }
    })

    // Construct prompt for Gemini
    const prompt = `
You are an expert content processor that extracts structured information from email messages about engineering projects.

Given the following email context:
Subject: ${emailSubject}
Body: ${emailBody}

Attached images have been provided.

Review the images and determine:
- which image is most suitable as a project hero image
- descriptive alt text for each image
- the machine brand the project is for


Existing taxonomy from Sanity:
Solutions (child): ${solutions.map((s: any) => `- ${s._id}: ${s.name}`).join('\n')}
Machine Brands: ${machineBrands.map((e: any) => `- ${e._id}: ${e.name}`).join('\n')}

Please review text and images and structure the following information:
1. A suitable project title
2. A concise summary of the project
3. identify the single best aligned Solution (child)
5. identify the Machine Brand this project relates to if possible, otherwise leave blank
6. Identify if a new Machine Brand needs to be added the Machine Brands
7. Select the hero image that would perform best as the lead image on the Steelform Engineering website
8. Generate one alt text entry for every image.

For Hero Image.
  Return the zero-based image index.

  Prioritise:
  1. Complete view of the repaired item.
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

For Alt Text
    Good example:
    "Completed CAT 390 excavator bucket rebuild ready for service"

    Poor example:
    "Photo 1"

Return a JSON object with the following structure:
{
  "title": "string",
  "summary": "string", 
  "heroImageIndex": "number",
  "imageAltText": "string[]",
  "relatedSolution": [{"id": "string"}, ...],
  "relatedMachineBrand": [{"id": "string"}, ...],
  "newMachineBrand": [{"brandName": "string"}]
}

Ensure that:
- All solution IDs reference existing child solutions
- The title is appropriate for an engineering project
- The summary is concise but informative
- At least one solution must be provided
- Ignore email signatures
- Ignore phone numbers
- Ignore email addresses
- Ignore confidentiality notices
- Ignore legal disclaimers
- Ignore sender contact details
- Ignore quoted email chains
`
    const imageParts = images.map(img => ({
      inlineData: {
        data: img.buffer.toString('base64'),
        mimeType: img.contentType
      }
    }))

    // call gemini with the prompt and pass the actual images.
    const result = await model.generateContent([
      prompt,
      ...imageParts
    ])

    const response = await result.response
    const json = JSON.parse(response.text())

    // Validate that we have at least one solution after parsing
    if (!json.relatedSolution || json.relatedSolution.length === 0) {
      throw new Error('Gemini did not return any solutions. At least one is required.')
    }
    
    return json as GeminiProjectData
  } catch (error) {
    console.error('Gemini processing error:', error)
    // Re-throw the error so it can be handled by the caller
    throw new Error(`Failed to process email with Gemini: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}