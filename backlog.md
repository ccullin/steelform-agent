## BACKLOG

### no api error handling
[ ] handle failed LLM call attepmts, e.g. when LLM is busy.  may not be a problem with paid LLM

#### 1. Graph Subscription Management
[x] no ability to subscribe and renew the subcription every 24-48 hours

#### 2. Gemini Integration
[x] No structured JSON output using Gemini with responseSchema
[x] No LLM-based content structuring from email content
[x] No taxonomy lookup and reference mapping via Gemini
[ ] No validation of RelatedSolution || newSolution
[x] not choosing herImage it is using the first image
[x] not using standard sanity schema
[x] not generating alt text for all images
[x] clean email body to remove signatures etc before handing to Gemini
[x] use gemini vision for image processing

[ ] No dynamic creation of new `equipmentType` documents in Sanity when needed

#### 4. Content Processing Logic
[x] Missing logic to select best HeroImage from included images  
[x] Missing logic to prepare title, image alt text, and project summary
[x] No comprehensive email content parsing for structured data extraction

#### 5. Data Validation & Sanitization
[ ] No validation of extracted fields before writing to Sanity
[x] No reference ID validation (solutions, industries, equipmentTypes)

#### 6. Duplicate Handling
[x] No log of processed emails maintained as Sanity document
[ ] No slug supplication checking 

#### 7. Error Handling & Retry Logic
[ ] No explicit retry behavior for API calls that fail
[ ] No handling for missed or duplicated webhooks

### Architecture Gaps:
[x] - ❌ No dedicated Gemini integration module (`src/lib/gemini.ts`)
[ ] - ❌ Missing proper error handling for all API calls
[ ] - ❌ No logging or monitoring of processed emails

### Implementation Structure:
- ✅ Webhook route exists at `src/app/api/webhooks/graph/route.ts`
- ✅ Core logic in `src/lib/graph-agent.ts` and `src/lib/sanity.ts`
[ ] - ❌ Missing cron endpoint for subscription renewal
[ ] - ❌ No dedicated configuration module (`src/lib/config.ts`)

### Agent processing status reporting
[ ] - Sanity dashbaord for the Agent Processing Record