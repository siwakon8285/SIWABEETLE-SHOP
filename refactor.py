import os
import re

base_dir = r"c:\Projects_Siwabeetle_Shop\Siwabeetle Shop\backend\src"
routes_file = os.path.join(base_dir, "routes", "mod.rs")
handlers_dir = os.path.join(base_dir, "handlers")

# Read the whole routes/mod.rs
with open(routes_file, 'r', encoding='utf-8') as f:
    content = f.read()

# We will split handlers out, but honestly, it's safer to just move `routes/mod.rs` to `handlers/mod.rs` completely,
# and rewrite `routes/mod.rs` to be just route aggregation.
# Wait, `main.rs` is doing route aggregation!
# Let's just rename `routes/mod.rs` into `handlers/mod.rs`, replace occurrences of `crate::AppState` with `crate::state::AppState`, etc.

# Move routes/mod.rs -> handlers/mod.rs
handlers_mod_file = os.path.join(handlers_dir, "mod.rs")
with open(handlers_mod_file, 'w', encoding='utf-8') as f:
    # Fix AppState import
    new_content = content.replace("use crate::AppState;", "use crate::state::AppState;")
    f.write(new_content)

# Empty routes/mod.rs (it's no longer doing anything right now, main.rs does it all)
with open(routes_file, 'w', encoding='utf-8') as f:
    f.write("// Route aggregation to be implemented here in future\n")

print("Moved routes/mod.rs to handlers/mod.rs")

# Now update main.rs to use handlers:: instead of routes::
main_file = os.path.join(base_dir, "main.rs")
with open(main_file, 'r', encoding='utf-8') as f:
    main_content = f.read()

main_content = main_content.replace("post(routes::", "post(crate::handlers::")
main_content = main_content.replace("get(routes::", "get(crate::handlers::")
main_content = main_content.replace("put(routes::", "put(crate::handlers::")
main_content = main_content.replace("delete(routes::", "delete(crate::handlers::")

with open(main_file, 'w', encoding='utf-8') as f:
    f.write(main_content)

print("Refactored main.rs to use handlers")
