
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://neqwjvjxotlauzkeqbsp.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5lcXdqdmp4b3RsYXV6a2VxYnNwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4OTEyMzksImV4cCI6MjA4NTQ2NzIzOX0.w97u9MRru7_o1CAnDfDYcNVLBk3NGhM_foH6inDVihM'

export const supabase = createClient(supabaseUrl, supabaseKey)
