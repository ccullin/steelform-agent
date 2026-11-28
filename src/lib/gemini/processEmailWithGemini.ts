import { genAI, DEFAULT_MODEL } from './config'
import { sanityClient } from '../createSanityProject'
import { CreateProjectInput } from '../createSanityProject'
import { SchemaType, ObjectSchema, ArraySchema, StringSchema } from '@google/generative-ai'
import { GeminiProjectData } from '../types/projectTypes'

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
    solutions: {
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
    industries: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          name: { type: SchemaType.STRING }
        },
        required: ['id']
      } as ObjectSchema,
      description: 'Array of industry references for the project'
    },
    equipmentTypes: {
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
    newEquipmentTypes: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
          description: { type: SchemaType.STRING }
        },
        required: ['name']
      } as ObjectSchema,
      description: 'Array of new equipment types to be created in Sanity'
    }
  },
  required: ['title', 'summary', 'solutions']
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
  images: { filename: string; contentType: string; buffer: Buffer }[]
): Promise<GeminiProjectData> {
  try {
    // Query existing taxonomy from Sanity
    const [solutions, industries, equipmentTypes] = await Promise.all([
      sanityClient.fetch(
        `*[_type == "solution" && solutionType == "child"] { _id, name }`
      ),
      sanityClient.fetch(`*[_type == "industry"] { _id, name }`),
      sanityClient.fetch(`*[_type == "equipmentType"] { _id, name }`)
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
      existingIndustries: industries,
      existingEquipmentTypes: equipmentTypes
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

Images included in the email (for reference):
${images.map((img, i) => `${i + 1}. ${img.filename} (${img.contentType})`).join('\n')}

Existing taxonomy from Sanity:
Solutions (child): ${solutions.map((s: any) => `- ${s._id}: ${s.name}`).join('\n')}
Industries: ${industries.map((i: any) => `- ${i._id}: ${i.name}`).join('\n')}
Equipment Types: ${equipmentTypes.map((e: any) => `- ${e._id}: ${e.name}`).join('\n')}

Please review text and images and structure the following information:
1. A suitable project title
2. A concise summary of the project scope/overview
3. References to existing solutions (child solutions) - at least one required, but can be multiple
4. References to existing industries (if possible)
5. References to existing equipment types (if possible)
6. Any new equipment types that should be created in Sanity

Return a JSON object with the following structure:
{
  "title": "string",
  "summary": "string", 
  "solutions": [{"id": "string"}, ...],
  "industries": [{"id": "string"}, ...],
  "equipmentTypes": [{"id": "string"}, ...],
  "newEquipmentTypes": [{"name": "string", "description": "string"}]
}

Ensure that:
- All solution IDs reference existing child solutions
- All industry IDs reference existing industries  
- All equipment type IDs reference existing equipment types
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

    const result = await model.generateContent(prompt)
    const response = await result.response
    const json = JSON.parse(response.text())
    
    // Validate that we have at least one solution after parsing
    if (!json.solutions || json.solutions.length === 0) {
      throw new Error('Gemini did not return any solutions. At least one is required.')
    }
    
    return json as GeminiProjectData
  } catch (error) {
    console.error('Gemini processing error:', error)
    // Re-throw the error so it can be handled by the caller
    throw new Error(`Failed to process email with Gemini: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}