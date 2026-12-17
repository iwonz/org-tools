## MODIFIED Requirements

### Requirement: Password lifecycle uses bounded Argon2id credentials
Account passwords SHALL contain 8 through 128 Unicode code points and SHALL be stored with a unique salt
using Argon2id at 64 MiB memory, three iterations, and parallelism one. Encoded parameters SHALL be
retained and upgraded after a successful login when policy increases. Temporary passwords SHALL
require replacement before the product is available. Login errors SHALL NOT distinguish unknown
accounts from incorrect passwords.

#### Scenario: Use a temporary password
- **WHEN** a newly created or reset account signs in with its temporary password
- **THEN** only the password-change workflow is available until a compliant new password is stored

#### Scenario: Reject an invalid password
- **WHEN** setup, signup, initial password creation, reset, or password change receives a password outside the length bounds
- **THEN** no credential or session changes and a localized validation error is returned

#### Scenario: Use the minimum password length
- **WHEN** a user chooses exactly eight Unicode code points during setup, signup, initial password creation, password change or local recovery
- **THEN** the password meets the length requirement and can be used for sign-in and current-password confirmation

#### Scenario: Keep the backup passphrase independent
- **WHEN** an administrator confirms a backup or restore with a valid eight-character account password
- **THEN** the account password meets the length requirement and the separate encryption passphrase still requires 15 through 128 Unicode code points
