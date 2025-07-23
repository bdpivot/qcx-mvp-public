-- Update the default NDA template with the new professional content
UPDATE public.legal_templates 
SET content = 'CONFIDENTIALITY AGREEMENT

This Confidentiality Agreement is entered into as of the [DATE] day of [MONTH], [YEAR], by and between [CLIENT_COMPANY] ("[CLIENT_NAME]"), on the one hand, and [COMPANY_NAME] ("Company"), on the other.

BACKGROUND

WHEREAS, Company and [CLIENT_NAME] have entered into an agreement through which Company will be given certain technology documentation and information.

WHEREAS, Company will receive certain documentation and information that are likely to include confidential and proprietary information of [CLIENT_NAME]; and

WHEREAS, [CLIENT_NAME] wishes to maintain the confidentiality of such information;

NOW, THEREFORE, in consideration of the foregoing premises, the mutual covenants and agreements hereinafter set forth and other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the parties hereto covenant and agree as follows:

AGREEMENTS

1. [CLIENT_NAME] agrees to provide Company access to certain of its confidential and proprietary information in order to enable Company to provide business proposals to [CLIENT_NAME].

2. Company understands and agrees that the "Confidential Information" (as that term is defined herein) that becomes available to them is the sole property of [CLIENT_NAME] and constitutes proprietary information and/or trade secrets of [CLIENT_NAME].

3. For the purposes of this Agreement, "Confidential Information" of [CLIENT_NAME] shall include, but is not limited to business and/or strategic plans; cost and pricing information and/or policies; technology projects; customer information; technology information and documentation. Confidential Information shall not include information that is generally known to the public or information that is in the public domain through no act of Company.

4. Company understands and agrees that any Confidential Information of [CLIENT_NAME] to which it has access will be used solely for the purpose of providing business proposals to [CLIENT_NAME]. Company further understands and agrees that it will keep such Confidential Information confidential and will not possess, use or disclose any such Confidential Information other than for the legitimate business purpose of both [CLIENT_NAME] and Company as described in this Paragraph 4. Company agrees to inform each and every employee or contractor of Company who comes in contact with any Confidential Information of [CLIENT_NAME] of the obligations under this Agreement and agrees that it will be liable for any disclosure by any of its employees or contractors of such Confidential Information.

5. Company acknowledges and agrees that a breach of this Agreement would cause irreparable harm to [CLIENT_NAME] and that [CLIENT_NAME]''s remedy at law for such breach would be inadequate and that, in addition to such other remedies as may be available to it at law or in equity, [CLIENT_NAME] will be entitled to injunctive relief to enforce its rights.

IN WITNESS WHEREOF, the parties hereto have caused this Agreement to be executed as of the date below.

[CLIENT_COMPANY]

By ___________________________
    _____________________,___________________
    Name and Title

[COMPANY_NAME]

By ___________________________
    _____________________,___________________
    Name and Title

Dated_________________________',
updated_at = now()
WHERE template_type = 'nda' AND name = 'Standard NDA';