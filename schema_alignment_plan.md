# Schema Alignment Plan for SteelForm Agent

## Overview
This document outlines the alignment between Sanity.io schema definitions, TypeScript implementations, and GROQ queries to ensure maintainability and consistency across the project.

## Current State Analysis

### 1. Processor File Review (`/Users/chriscullin/Code/steelform-agent/src/lib/gemini/processor.ts`)

The processor file defines a structured response schema for Gemini that maps directly to Sanity document structures:

#### Key Schema Elements:
- **projectResponseSchema**: Defines the expected JSON structure from Gemini
- **GeminiProjectData Interface**: TypeScript interface matching the Gemini response
- **Query Structure**: Fetches existing taxonomy data from Sanity (solutions, industries, equipment types)
- **Validation Logic**: Ensures at least one solution is provided and validates references

#### Schema Alignment:
The processor defines a structured schema that expects:
- `title` (string) - Project title
- `summary` (string) - Project overview 
- `solutions` (array of objects with id required)
- `industries` (array of objects with id required)
- `equipmentTypes` (array of objects with id required)
- `newEquipmentTypes` (array of objects with name required)

### 2. Sanity Integration (`/Users/chriscullin/Code/steelform-agent/src/lib/sanity.ts`)

The sanity integration file shows how documents are created in Sanity:

#### Key Elements:
- **CreateProjectInput Interface**: Defines the input structure for creating projects
- **Document Creation Logic**: Creates project documents with proper references to solutions, industries, and equipment types
- **Image Handling**: Processes hero images and gallery images using `imageWithAlt` schema type
- **Reference Resolution**: Resolves child solution IDs from Sanity

### 3. Schema Relationships

Based on the code analysis:
1. Projects are created with `_type: 'project'`
2. Solutions have a `solutionType` field that can be "child" 
3. Images use the `imageWithAlt` schema type for both hero and gallery images
4. References to other documents are properly structured using `_ref` fields

## Alignment Status

### ✅ Already Aligned
- The TypeScript interfaces in `processor.ts` correctly map to the expected Sanity document structure
- GROQ queries in processor.ts fetch existing taxonomy data that matches the schema expectations
- The `CreateProjectInput` interface aligns with how projects are created in `sanity.ts`
- Image handling uses proper `imageWithAlt` schema type

### ⚠️ Areas for Improvement
1. **Schema Documentation**: Missing explicit schema definitions for project, solution, industry, and equipmentType types
2. **Type Safety**: Could benefit from more comprehensive TypeScript typing across the entire codebase
3. **Consistency**: Need to ensure all GROQ queries consistently select required fields

## Recommendations

### 1. Create Explicit Schema Definitions (Recommended)
Create a dedicated schema file that explicitly defines:
- `project` document type with proper field definitions
- `solution` document type including `solutionType` field 
- `industry` document type
- `equipmentType` document type
- `imageWithAlt` object type

### 2. Enhance Type Safety (Recommended)
- Add comprehensive TypeScript interfaces for all Sanity document types
- Create a unified types file that can be imported throughout the project
- Implement proper validation at multiple levels

### 3. Improve Documentation (Required)
- Document all schema relationships and field meanings
- Provide examples of how to query each type
- Include information about reference structures

## Implementation Plan

1. **Create Schema Definitions File** (`src/lib/sanity/schema.ts` or similar):
   - Define `project`, `solution`, `industry`, `equipmentType`, and `imageWithAlt` types
   - Ensure all field definitions are consistent with current usage

2. **Update TypeScript Interfaces**:
   - Create comprehensive interfaces that match the schema exactly
   - Add proper validation logic where needed

3. **Document Usage Patterns**:
   - Provide examples of GROQ queries for each type
   - Document reference structures and relationships

4. **Verify Consistency**:
   - Ensure all existing code uses the defined schemas consistently
   - Test that all references work correctly with Sanity's schema validation

## Next Steps

1. Review current implementation in `processor.ts` and `sanity.ts`
2. Create explicit schema definitions based on actual usage patterns
3. Update TypeScript interfaces to match these schemas exactly
4. Document the alignment for future maintainers
5. Implement any necessary type safety improvements

This plan ensures that all components of the system (Gemini processor, Sanity integration, and TypeScript types) are properly aligned with each other while maintaining consistency with the actual codebase implementation.