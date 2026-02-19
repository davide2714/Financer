import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Download, Upload, Save, Edit2, X, Check } from 'lucide-react';
import { Note } from '../types';

const Notes: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const savedNotes = localStorage.getItem('financer_notes');
    if (savedNotes) {
      try {
        setNotes(JSON.parse(savedNotes));
      } catch (e) {
        console.error('Failed to parse notes', e);
      }
    }
  }, []);

  // Save to localStorage whenever notes change
  useEffect(() => {
    localStorage.setItem('financer_notes', JSON.stringify(notes));
  }, [notes]);

  const handleAddNote = () => {
    if (!newNoteContent.trim()) return;
    
    const newNote: Note = {
      id: crypto.randomUUID(),
      content: newNoteContent,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    
    setNotes([newNote, ...notes]);
    setNewNoteContent('');
  };

  const handleDeleteNote = (id: string) => {
    if (confirm('Are you sure you want to delete this note?')) {
      setNotes(notes.filter(n => n.id !== id));
    }
  };

  const startEditing = (note: Note) => {
    setIsEditing(note.id);
    setEditContent(note.content);
  };

  const saveEdit = () => {
    if (!isEditing) return;
    
    setNotes(notes.map(n => 
      n.id === isEditing 
        ? { ...n, content: editContent, updatedAt: Date.now() }
        : n
    ));
    setIsEditing(null);
    setEditContent('');
  };

  const cancelEdit = () => {
    setIsEditing(null);
    setEditContent('');
  };

  // CSV Export
  const handleExportCsv = () => {
    // CSV Header
    let csvContent = "data:text/csv;charset=utf-8,ID,Content,Created At,Updated At\n";
    
    notes.forEach(note => {
      // Escape quotes in content
      const safeContent = `"${note.content.replace(/"/g, '""')}"`;
      const created = new Date(note.createdAt).toISOString();
      const updated = new Date(note.updatedAt).toISOString();
      
      csvContent += `${note.id},${safeContent},${created},${updated}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `financer_notes_backup_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Import
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      try {
        const lines = text.split('\n');
        const newNotes: Note[] = [];
        
        // Skip header row (index 0)
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          // Simple CSV parser for this specific format
          // Matches: id, "content", date, date
          // Note: This regex is basic and assumes the export format we generated
          // A more robust parser might be needed for complex user-generated CSVs
          // But for backup/restore of our own format, this logic is usually sufficient if we are careful.
          
          // Actually, let's use a slightly more robust split that respects quotes
          const parts: string[] = [];
          let current = '';
          let inQuotes = false;
          
          for (let char of line) {
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              parts.push(current);
              current = '';
            } else {
              current += char;
            }
          }
          parts.push(current);

          if (parts.length >= 4) {
             // Remove surrounding quotes from content if present (and unescape double quotes)
             let content = parts[1];
             if (content.startsWith('"') && content.endsWith('"')) {
                 content = content.substring(1, content.length - 1).replace(/""/g, '"');
             }

             newNotes.push({
               id: parts[0] || crypto.randomUUID(),
               content: content,
               createdAt: new Date(parts[2]).getTime() || Date.now(),
               updatedAt: new Date(parts[3]).getTime() || Date.now()
             });
          }
        }

        if (newNotes.length > 0) {
            // Merge or Replace? Let's append/merge unique IDs to avoid duplicates if possible, 
            // or just replace. The user requirement says "restorable", usually implies restoring state.
            // Let's add them to existing notes, avoiding ID collisions?
            // Or maybe just prepend them.
            
            // Let's filter out any that already exist by ID to prevent duplicates
            const existingIds = new Set(notes.map(n => n.id));
            const uniqueNewNotes = newNotes.filter(n => !existingIds.has(n.id));
            
            setNotes([...uniqueNewNotes, ...notes]);
            alert(`Imported ${uniqueNewNotes.length} notes successfully.`);
        } else {
            alert('No valid notes found in CSV.');
        }

      } catch (err) {
        console.error(err);
        alert('Failed to parse CSV file.');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-fade-in">
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Notes</h1>
          <p className="text-muted mt-1">Capture your thoughts and ideas.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-4 py-2 bg-surface border border-white/10 rounded-xl text-sm font-medium hover:bg-white/5 transition-colors"
          >
            <Download size={16} />
            Backup CSV
          </button>
          <button 
            onClick={handleImportClick}
            className="flex items-center gap-2 px-4 py-2 bg-surface border border-white/10 rounded-xl text-sm font-medium hover:bg-white/5 transition-colors"
          >
            <Upload size={16} />
            Restore CSV
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".csv" 
            className="hidden" 
          />
        </div>
      </header>

      {/* Add Note Input */}
      <div className="bg-surface border border-white/10 rounded-2xl p-4 shadow-lg">
        <textarea
          value={newNoteContent}
          onChange={(e) => setNewNoteContent(e.target.value)}
          placeholder="Write a new note..."
          className="w-full bg-transparent text-white placeholder-muted/50 outline-none resize-none min-h-[80px]"
        />
        <div className="flex justify-end mt-2">
          <button
            onClick={handleAddNote}
            disabled={!newNoteContent.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-black font-bold rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus size={16} />
            Add Note
          </button>
        </div>
      </div>

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {notes.map(note => (
          <div key={note.id} className="group bg-surface border border-white/5 hover:border-white/10 rounded-2xl p-5 transition-all hover:shadow-xl flex flex-col h-full">
            {isEditing === note.id ? (
              <div className="flex-1 flex flex-col">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full flex-1 bg-black/20 text-white p-2 rounded-lg outline-none resize-none mb-2 border border-primary/30"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button onClick={cancelEdit} className="p-2 text-muted hover:text-white"><X size={16}/></button>
                  <button onClick={saveEdit} className="p-2 text-primary hover:text-primary/80"><Check size={16}/></button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 whitespace-pre-wrap text-white/90 leading-relaxed mb-4">
                  {note.content}
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-white/5 mt-auto">
                  <span className="text-xs text-muted font-mono">
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => startEditing(note)}
                      className="p-1.5 text-muted hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button 
                      onClick={() => handleDeleteNote(note.id)}
                      className="p-1.5 text-muted hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
        
        {notes.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-12 text-muted/50 border-2 border-dashed border-white/5 rounded-3xl">
                <p>No notes yet. Start writing!</p>
            </div>
        )}
      </div>
    </div>
  );
};

export default Notes;
