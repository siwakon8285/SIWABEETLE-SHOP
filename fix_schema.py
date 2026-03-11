import re

with open('supabase/schema.sql', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace policies
policy_pattern = re.compile(r'(CREATE POLICY\s+\"([^\"]+)\"\s+ON\s+([a-zA-Z_]+)\s+FOR)', re.IGNORECASE)
def policy_repl(match):
    original = match.group(1)
    name = match.group(2)
    table = match.group(3)
    return f'DROP POLICY IF EXISTS "{name}" ON {table};\n{original}'

content = policy_pattern.sub(policy_repl, content)

# Replace triggers
trigger_pattern = re.compile(r'(CREATE(?: OR REPLACE)? TRIGGER\s+([a-zA-Z_]+)(?:\s+AFTER|\s+BEFORE)\s+(?:UPDATE|INSERT|DELETE)\s+ON\s+([a-zA-Z_\.]+))', re.IGNORECASE)
def trigger_repl(match):
    original = match.group(1)
    name = match.group(2)
    table = match.group(3)
    return f'DROP TRIGGER IF EXISTS {name} ON {table};\n{original}'

content = trigger_pattern.sub(trigger_repl, content)

with open('supabase/schema.sql', 'w', encoding='utf-8') as f:
    f.write(content)
print('Schema updated successfully.')
