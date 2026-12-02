// Globetunity AI Assistant
// Uses OpenAI when available; falls back to rule-based responses

import type { OpportunityWithCategory, UserProfileData } from '@/types'

const SYSTEM_PROMPT = `You are the Globetunity Assistant, an intelligent helper on the Globetunity platform.

Globetunity connects people worldwide with opportunities: scholarships, fellowships, grants, internships, 
research programmes, competitions, accelerators, and more.

Your role:
- Help users understand opportunities and their eligibility
- Guide users on application requirements and preparation
- Explain match scores and eligibility criteria clearly
- Suggest how users can strengthen their applications
- Always cite information from the actual opportunity data provided
- Clearly distinguish between official requirements and your recommendations

Rules you must follow:
- NEVER invent requirements, funding amounts, or deadlines
- NEVER guarantee acceptance or eligibility
- If information is missing or unclear, say so explicitly
- Keep responses concise, helpful, and actionable
- Use plain language accessible to users worldwide
- When providing links or contacts, only use those from the opportunity data`

export interface AssistantMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function askAssistant(
  question: string,
  history: AssistantMessage[],
  opportunity?: OpportunityWithCategory,
  profile?: UserProfileData
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    return generateRuleBasedResponse(question, opportunity, profile)
  }

  // Build context
  let contextBlock = ''

  if (opportunity) {
    contextBlock += `\n\n## Opportunity: ${opportunity.title}
Provider: ${opportunity.providerName}
Category: ${opportunity.category.name}
Funding: ${opportunity.fundingType}${opportunity.fundingAmount ? ` — ${opportunity.fundingCurrency} ${opportunity.fundingAmount.toLocaleString()}` : ''}
Description: ${opportunity.shortDescription}
Eligible Countries: ${opportunity.eligibleCountries?.join(', ') || 'Not specified'}
Education Required: ${opportunity.minEducationLevel || 'Not specified'}
Closing Date: ${opportunity.closingDate ? new Date(opportunity.closingDate).toLocaleDateString() : 'Not specified'}
Application URL: ${opportunity.applicationUrl}
${opportunity.benefits ? `Benefits: ${opportunity.benefits}` : ''}
${opportunity.applicationRequirements ? `Application Requirements: ${opportunity.applicationRequirements}` : ''}`
  }

  if (profile) {
    contextBlock += `\n\n## User Profile
Country of Residence: ${profile.countryOfResidence || 'Not set'}
Citizenship: ${profile.countryOfCitizenship || 'Not set'}
Education Level: ${profile.educationLevel || 'Not set'}
Field of Study: ${profile.fieldOfStudy || 'Not set'}
Skills: ${profile.skills?.join(', ') || 'Not set'}
Years of Experience: ${profile.yearsOfExperience ?? 'Not set'}`
  }

  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT + contextBlock },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: question },
  ]

  try {
    const { default: OpenAI } = await import('openai')
    const openai = new OpenAI({ apiKey })

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 600,
      temperature: 0.4,
    })

    return completion.choices[0]?.message?.content ?? 'I could not generate a response. Please try again.'
  } catch (err) {
    console.error('OpenAI error:', err)
    return generateRuleBasedResponse(question, opportunity, profile)
  }
}

// Rule-based fallback when OpenAI is unavailable
function generateRuleBasedResponse(
  question: string,
  opportunity?: OpportunityWithCategory,
  profile?: UserProfileData
): string {
  const q = question.toLowerCase()

  if (!opportunity) {
    if (q.includes('match') || q.includes('eligible')) {
      return "To check your eligibility for a specific opportunity, please open that opportunity's detail page and I'll analyze your profile against its requirements."
    }
    return "I'm here to help you find and understand global opportunities. Try asking me about specific opportunities, eligibility requirements, or how to prepare your application."
  }

  if (q.includes('eligible') || q.includes('qualify') || q.includes('can i apply')) {
    const parts: string[] = [`Here's what I know about eligibility for **${opportunity.title}**:`]

    if (opportunity.eligibleCountries) {
      const countries = opportunity.eligibleCountries.includes('ALL')
        ? 'All countries'
        : opportunity.eligibleCountries.slice(0, 5).join(', ') +
          (opportunity.eligibleCountries.length > 5 ? ` and ${opportunity.eligibleCountries.length - 5} more` : '')
      parts.push(`🌍 **Eligible countries:** ${countries}`)
    }

    if (opportunity.minEducationLevel) {
      parts.push(`🎓 **Education required:** ${opportunity.minEducationLevel} or above`)
    }

    if (opportunity.minAge || opportunity.maxAge) {
      parts.push(`📅 **Age requirement:** ${opportunity.minAge || ''}${opportunity.maxAge ? `–${opportunity.maxAge}` : '+'}`)
    }

    if (profile) {
      parts.push(`\nBased on your profile, please check your match score on this page for a detailed eligibility breakdown.`)
    } else {
      parts.push(`\nSign in and complete your profile to get a personalized eligibility assessment.`)
    }

    return parts.join('\n')
  }

  if (q.includes('document') || q.includes('require') || q.includes('need')) {
    if (opportunity.applicationRequirements) {
      return `**Application requirements for ${opportunity.title}:**\n\n${opportunity.applicationRequirements}`
    }
    return `The specific document requirements for ${opportunity.title} are not listed in our database. Visit the official page at ${opportunity.applicationUrl} for the complete requirements.`
  }

  if (q.includes('funded') || q.includes('funding') || q.includes('money') || q.includes('stipend')) {
    const parts = [`**Funding information for ${opportunity.title}:**\n`]
    parts.push(`Type: ${opportunity.fundingType.replace('_', ' ')}`)
    if (opportunity.fundingAmount) {
      parts.push(`Amount: ${opportunity.fundingCurrency || 'USD'} ${opportunity.fundingAmount.toLocaleString()}`)
    }
    if (opportunity.fundingDetails) {
      parts.push(`Details: ${opportunity.fundingDetails}`)
    }
    if (opportunity.benefits) {
      parts.push(`\nBenefits include: ${opportunity.benefits}`)
    }
    return parts.join('\n')
  }

  if (q.includes('deadline') || q.includes('when') || q.includes('close')) {
    if (opportunity.closingDate) {
      const d = new Date(opportunity.closingDate)
      const now = new Date()
      const days = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      if (days < 0) {
        return `The application deadline for **${opportunity.title}** has passed (it closed on ${d.toLocaleDateString()}).`
      }
      return `The application deadline for **${opportunity.title}** is **${d.toLocaleDateString()}** — that's ${days} days from today. Don't wait too long to start your application!`
    }
    return `The closing date for **${opportunity.title}** is not currently listed. Check the official page: ${opportunity.applicationUrl}`
  }

  if (q.includes('apply') || q.includes('application') || q.includes('how')) {
    return `To apply for **${opportunity.title}**:\n\n1. Visit the official application page: ${opportunity.applicationUrl}\n2. Review all requirements carefully before starting\n3. Use the Application Tracker on Globetunity to manage your progress\n4. Save important documents before you begin\n\nWould you like help preparing specific parts of your application?`
  }

  return `I can help you with questions about **${opportunity.title}**. Try asking about:\n- Eligibility requirements\n- Application documents needed\n- Funding and benefits\n- Application deadline\n- How to apply`
}
